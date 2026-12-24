/**
 * SN-01 — compile a personalised headline edition from allow-listed RSS.
 */
import { createHash } from "node:crypto";
import {
    REGION_FEED_LISTS,
    INTEREST_FEED_LISTS,
    ZIMBABWE_KEYWORDS,
    SOUTH_AFRICA_KEYWORDS,
    INDIA_KEYWORDS,
    CHINA_KEYWORDS,
    NIGERIA_KEYWORDS,
    KENYA_KEYWORDS,
    UK_KEYWORDS,
    US_KEYWORDS,
    UAE_KEYWORDS,
    SINGAPORE_KEYWORDS,
    MALAYSIA_KEYWORDS,
    AUSTRALIA_KEYWORDS,
    CANADA_KEYWORDS,
    EUROPE_KEYWORDS,
    SEA_KEYWORDS,
    EAST_ASIA_KEYWORDS,
    MINING_KEYWORDS,
    SARAH_NEWS_PUBLISHER_ALLOWLIST,
} from "./sarahNewsSources.js";
import { fetchRssFeedCached } from "./sarahNewsRssCache.js";
import { decodeEntities, newsCardTeaser } from "./sarahNewsRss.js";
import {
    editionCacheKey,
    getCachedSarahNewsEdition,
    setCachedSarahNewsEdition,
} from "./sarahNewsEditionCache.js";
import { DEFAULT_SARAH_NEWS_PROFILE } from "./sarahNewsProfileService.js";
import {
    composeSarahArticleBody,
    composeSarahArticleBodyFull,
    heroImageUrl,
    storyHasPublishableDetail,
    teaserFromSarahArticle,
    extractSingleStoryDetail,
} from "./sarahNewsArticleComposer.js";
import {
    applyEditorialPriorityMix,
    detectSarahBreaking,
    sarahNewsTopicLabel,
} from "./sarahNewsEditorialPolicy.js";
import { llmRewriteStoryAsSarah, sarahNewsLlmRewriteEnabled } from "./sarahNewsLlmEditorService.js";
import { publisherStoryStockImage, resolveStoryImageUrl } from "./sarahNewsImageService.js";
import {
    getSarahNewsEditionSnapshot,
    previousBriefingSlot,
    saveSarahNewsEditionSnapshot,
    localDayKey,
} from "./sarahNewsEditionStore.js";
import {
    applyCrossSlotDedupe,
    applyProfileCoverageMix,
    backfillEditionStories,
    rankStoriesForSlot,
} from "./sarahNewsSlotPolicy.js";

function storyId(seed) {
    return `story_${createHash("sha256").update(seed).digest("hex").slice(0, 16)}`;
}

export function slotForNow(date = new Date()) {
    const h = date.getHours();
    if (h < 11) return "morning";
    if (h < 16) return "lunch";
    return "evening";
}

function matchesRegionFilter(region, item, feedMeta) {
    if (feedMeta?.nativeRegion === region) return true;
    const hay = `${item.title} ${item.description}`;
    if (region === "zw") return ZIMBABWE_KEYWORDS.test(hay);
    if (region === "za") return SOUTH_AFRICA_KEYWORDS.test(hay);
    if (region === "in") return INDIA_KEYWORDS.test(hay);
    if (region === "cn") return CHINA_KEYWORDS.test(hay);
    if (region === "ng") return NIGERIA_KEYWORDS.test(hay);
    if (region === "ke") return KENYA_KEYWORDS.test(hay);
    if (region === "gb") return UK_KEYWORDS.test(hay);
    if (region === "us") return US_KEYWORDS.test(hay);
    if (region === "ca") return CANADA_KEYWORDS.test(hay);
    if (region === "ae") return UAE_KEYWORDS.test(hay);
    if (region === "sg") return SINGAPORE_KEYWORDS.test(hay);
    if (region === "my") return MALAYSIA_KEYWORDS.test(hay);
    if (region === "au") return AUSTRALIA_KEYWORDS.test(hay);
    if (region === "eu") return EUROPE_KEYWORDS.test(hay);
    if (region === "sea") return SEA_KEYWORDS.test(hay);
    if (region === "eastasia") return EAST_ASIA_KEYWORDS.test(hay);
    if (region === "africa") return true;
    if (region === "world") return true;
    return true;
}

function matchesInterestFilter(interest, item) {
    if (interest !== "mining") return true;
    const hay = `${item.title} ${item.description}`;
    return MINING_KEYWORDS.test(hay);
}

/**
 * @param {object} item
 * @param {{ nativeRegion?: string, tags?: string[] }} meta
 * @param {string[]} regionTags
 * @param {string[]} regionOrder — user profile region priority
 */
function pickRegionForItem(item, meta, regionTags, regionOrder) {
    const matches = regionTags.filter((r) => matchesRegionFilter(r, item, meta));
    if (!matches.length) return null;
    if (meta.nativeRegion && matches.includes(meta.nativeRegion)) return meta.nativeRegion;
    for (const r of regionOrder) {
        if (matches.includes(r)) return r;
    }
    return matches[0];
}

/**
 * @param {object} item
 * @param {string[]} interestTags
 */
function pickInterestForItem(item, interestTags) {
    for (const interest of interestTags) {
        if (matchesInterestFilter(interest, item)) return interest;
    }
    return null;
}

/**
 * @param {object} profile
 * @param {{ slot?: string, uid?: string, persistEdition?: boolean, refresh?: boolean, useCache?: boolean }} [opts]
 */
export async function compileSarahNewsEdition(profile = {}, opts = {}) {
    const merged = {
        ...DEFAULT_SARAH_NEWS_PROFILE,
        ...profile,
        regions: profile.regions?.length ? profile.regions : DEFAULT_SARAH_NEWS_PROFILE.regions,
        interests: profile.interests?.length ? profile.interests : DEFAULT_SARAH_NEWS_PROFILE.interests,
        followTopics: profile.followTopics?.length
            ? profile.followTopics
            : DEFAULT_SARAH_NEWS_PROFILE.followTopics,
    };

    const slot = opts.slot || slotForNow();
    const uid = opts.uid;
    const dayKey = localDayKey();
    const useCache = opts.useCache !== false && !opts.refresh;
    if (uid && useCache) {
        const cacheKey = editionCacheKey(uid, slot, dayKey, merged);
        const cached = getCachedSarahNewsEdition(cacheKey);
        if (cached) return cached;
    }
    let previousEdition = null;
    const prevSlot = previousBriefingSlot(slot);
    if (uid && prevSlot) {
        previousEdition = await getSarahNewsEditionSnapshot(uid, prevSlot, dayKey);
    }
    const feedMap = new Map();

    function addFeeds(list, tag) {
        for (const feed of list || []) {
            const prev = feedMap.get(feed.url);
            if (prev) {
                prev.tags.push(tag);
                if (feed.nativeRegion && !prev.nativeRegion) {
                    prev.nativeRegion = feed.nativeRegion;
                }
            } else {
                feedMap.set(feed.url, { ...feed, tags: [tag] });
            }
        }
    }
    for (const region of merged.regions) {
        addFeeds(REGION_FEED_LISTS[region], `region:${region}`);
    }
    for (const interest of merged.interests) {
        addFeeds(INTEREST_FEED_LISTS[interest], `interest:${interest}`);
    }

    const stories = [];
    const seenLinks = new Set();

    await Promise.all(
        [...feedMap.entries()].map(async ([url, meta]) => {
            try {
                const items = await fetchRssFeedCached(url);
                for (const item of items) {
                    if (item.link && seenLinks.has(item.link)) continue;
                    const regionTags = meta.tags
                        .filter((t) => t.startsWith("region:"))
                        .map((t) => t.slice(7));
                    const interestTags = meta.tags
                        .filter((t) => t.startsWith("interest:"))
                        .map((t) => t.slice(9));

                    const regionTag = regionTags.length
                        ? pickRegionForItem(item, meta, regionTags, merged.regions)
                        : null;
                    const interestTag = interestTags.length
                        ? pickInterestForItem(item, interestTags)
                        : null;

                    if (!regionTag && !interestTag) continue;

                    const headline = decodeEntities(item.title || "");
                    const detail = extractSingleStoryDetail(
                        headline,
                        decodeEntities(item.description || "")
                    );
                    if (
                        !storyHasPublishableDetail({
                            headline,
                            summary: detail,
                        })
                    ) {
                        continue;
                    }

                    const id = storyId(item.link || item.title);

                    const draft = {
                        headline,
                        summary: detail,
                        focusedDetail: detail,
                        region: regionTag || null,
                        publishedAt: item.publishedAt,
                        interest: interestTag || null,
                    };
                    const articleBody =
                        composeSarahArticleBodyFull(draft) || composeSarahArticleBody(draft);
                    if (!articleBody) continue;
                    const summary = teaserFromSarahArticle(articleBody, 220) || newsCardTeaser(detail, 220);
                    const topicLabel = sarahNewsTopicLabel({
                        headline,
                        summary: detail,
                        sourceDetail: detail,
                        region: regionTag,
                        interest: interestTag,
                    });
                    stories.push({
                        storyId: id,
                        headline,
                        summary,
                        sourceDetail: detail.slice(0, 4_000),
                        focusedDetail: detail,
                        articleBody,
                        topicLabel,
                        byline: "Sarah",
                        sarahAuthored: true,
                        _rssImage: item.imageUrl,
                        link: item.link,
                        sourceNote: `Story taken from ${meta.publisher}.`,
                        publisher: meta.publisher,
                        region: regionTag || null,
                        interest: interestTag || null,
                        publishedAt: item.publishedAt,
                        confidence: "confirmed",
                        breaking: detectSarahBreaking({
                            headline,
                            summary: detail,
                            sourceDetail: detail,
                            publishedAt: item.publishedAt,
                        }),
                        storyStatus: "developing",
                    });
                    if (item.link) seenLinks.add(item.link);
                }
            } catch (err) {
                console.warn("[sarahNews] feed failed:", url, err.message);
            }
        })
    );

    let ranked = rankStoriesForSlot(stories, merged.followTopics, {
        slot,
        previousCompiledAt: previousEdition?.compiledAt,
    });
    const EDITION_HEADLINE_CAP = 120;
    ranked = applyProfileCoverageMix(ranked, merged, {
        headlineCap: EDITION_HEADLINE_CAP,
        minPerRegion: 4,
        minPerInterest: 4,
    });
    ranked = applyEditorialPriorityMix(ranked, { headlineCap: EDITION_HEADLINE_CAP });

    const dedupe = applyCrossSlotDedupe(ranked, previousEdition);
    ranked = backfillEditionStories(dedupe.stories, stories, 48);
    ranked = applyProfileCoverageMix(ranked, merged, {
        headlineCap: EDITION_HEADLINE_CAP,
        minPerRegion: 4,
        minPerInterest: 4,
    });
    ranked = applyEditorialPriorityMix(ranked, { headlineCap: EDITION_HEADLINE_CAP });

    if (sarahNewsLlmRewriteEnabled()) {
        const LLM_LIMIT = Math.min(Number(process.env.SARAH_NEWS_LLM_REWRITE_LIMIT) || 12, 24);
        const topForLlm = ranked.slice(0, LLM_LIMIT);
        await Promise.all(
            topForLlm.map(async (s) => {
                const rewritten = await llmRewriteStoryAsSarah(s);
                if (!rewritten?.articleBody) return;
                s.articleBody = rewritten.articleBody;
                if (rewritten.headline) s.headline = rewritten.headline;
                s.summary = teaserFromSarahArticle(s.articleBody, 220) || s.summary;
                s.topicLabel = sarahNewsTopicLabel(s);
            })
        );
    }

    const IMAGE_ENRICH_LIMIT = 72;
    const MAX_OG_FETCHES = 36;
    const forImages = ranked.slice(0, IMAGE_ENRICH_LIMIT);
    let ogBudget = MAX_OG_FETCHES;
    await Promise.all(
        forImages.map(async (s) => {
            const rssHero = heroImageUrl(s._rssImage);
            const fallback = publisherStoryStockImage(s.publisher, s.storyId, { region: s.region });
            if (rssHero) {
                s.imageUrl = rssHero;
                s.imageFallback = fallback;
                delete s._rssImage;
                return;
            }
            const allowOg = ogBudget > 0;
            if (allowOg) ogBudget -= 1;
            if (allowOg && s.link) {
                s.imageUrl = await resolveStoryImageUrl(
                    { link: s.link, publisher: s.publisher, rssImage: null },
                    { allowOgFetch: true, timeoutMs: 3500 }
                );
            } else {
                s.imageUrl = fallback;
            }
            if (!s.imageUrl) {
                s.imageUrl = fallback;
            }
            s.imageFallback = publisherStoryStockImage(s.publisher, `${s.storyId}:alt`, { region: s.region });
            delete s._rssImage;
        })
    );
    for (const s of ranked.slice(IMAGE_ENRICH_LIMIT)) {
        s.imageUrl = publisherStoryStockImage(s.publisher, s.storyId, { region: s.region });
        s.imageFallback = publisherStoryStockImage(s.publisher, `${s.storyId}:alt`, { region: s.region });
        delete s._rssImage;
    }

    const usedHeroUrls = new Set();
    for (const s of ranked) {
        let url = s.imageUrl;
        if (url && usedHeroUrls.has(url)) {
            url = publisherStoryStockImage(s.publisher, `${s.storyId}:dup`, { region: s.region });
        }
        usedHeroUrls.add(url);
        s.imageUrl = url;
        if (!s.imageFallback || s.imageFallback === s.imageUrl) {
            s.imageFallback = publisherStoryStockImage(s.publisher, `${s.storyId}:fb`, { region: s.region });
        }
    }

    const publisherVariety = new Set(ranked.map((s) => s.publisher).filter(Boolean));

    const top = ranked.slice(0, 1).map((s) => ({ ...s, breaking: s.breaking || detectSarahBreaking(s) }));
    const headlines = ranked.slice(0, EDITION_HEADLINE_CAP);
    const compiledAt = new Date().toISOString();
    const allFeatured = headlines.length ? headlines : top;

    if (uid && opts.persistEdition === true) {
        await saveSarahNewsEditionSnapshot(uid, {
            slot,
            compiledAt,
            stories: allFeatured.map((s) => ({
                storyId: s.storyId,
                headline: s.headline,
                publishedAt: s.publishedAt,
                link: s.link,
            })),
        });
    }

    const edition = {
        ok: true,
        slot,
        compiledAt,
        editionDay: dayKey,
        sourcePolicy: "sarah-editorial-v7",
        slotStats: {
            suppressedFromPriorSlot: dedupe.suppressed,
            updatedFromPriorSlot: dedupe.updated,
            priorSlot: prevSlot || null,
        },
        publishers: [...publisherVariety],
        allowlistSize: SARAH_NEWS_PUBLISHER_ALLOWLIST.length,
        disclaimer:
            "Sarah writes every article for you in the app — original storytelling built from the day’s reporting across your regions and topics.",
        topStories: top,
        headlines,
        storiesById: Object.fromEntries(allFeatured.map((s) => [s.storyId, s])),
    };

    if (uid && useCache) {
        setCachedSarahNewsEdition(editionCacheKey(uid, slot, dayKey, merged), edition);
    }

    const { ingestEditionIntoMemoryIfEnabled } = await import("../intelligence/sarahIntelligenceMemoryIngest.js");
    ingestEditionIntoMemoryIfEnabled(edition).catch(() => {});

    return edition;
}