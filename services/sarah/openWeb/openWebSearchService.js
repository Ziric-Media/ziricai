/**
 * Personal Sarah — open web search (Wikipedia, DuckDuckGo instant answers, optional Brave, optional Exa).
 */
import { htmlToPlainText, safeFetchText } from "./openWebSafeFetch.js";
import { fetchRssFeed } from "../news/sarahNewsRss.js";
import { exaEnabled } from "./exaResearchProvider.js";
import { readPageViaExa, supplementSearchWithExa } from "./openWebResearchRouter.js";
import {
    getPersonalSarahTurnEvidenceRegistry,
    recordPersonalSarahPageEvent,
    recordPersonalSarahSearchEvent,
} from "../personal/personalSarahTurnUsage.js";
import { hashOpenWebQuery, hashOpenWebUrl } from "../personal/personalSarahTurnEvidence.js";
import { openWebUsageOpts } from "../personal/personalSarahOpenWebUsageOpts.js";
import { getPersonalSarahTurnResearchBudget } from "../personal/personalSarahResearchBudget.js";

export function personalSarahOpenWebEnabled() {
    return String(process.env.PERSONAL_SARAH_OPEN_WEB_ENABLED || "true").toLowerCase() !== "false";
}

async function fetchJson(url, timeoutMs = 12_000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: {
                "User-Agent": "Mozilla/5.0 (compatible; ZiricAI-PersonalSarah/1.0)",
                Accept: "application/json",
            },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    } finally {
        clearTimeout(timer);
    }
}

/**
 * @param {string} query
 */
async function searchWikipedia(query) {
    const q = String(query || "").trim();
    if (!q) return [];
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=3&format=json&origin=*`;
    const searchData = await fetchJson(searchUrl);
    const hits = searchData?.query?.search || [];
    if (!hits.length) return [];

    const pageIds = hits.map((h) => h.pageid).join("|");
    const extractUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro&explaintext&pageids=${pageIds}&format=json&origin=*`;
    const extractData = await fetchJson(extractUrl);
    const pages = extractData?.query?.pages || {};

    return hits.map((h) => {
        const page = pages[String(h.pageid)] || {};
        return {
            source: "wikipedia",
            title: page.title || h.title,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent((page.title || h.title).replace(/ /g, "_"))}`,
            snippet: String(page.extract || h.snippet || "")
                .replace(/<[^>]+>/g, "")
                .slice(0, 900),
        };
    });
}

/**
 * @param {string} query
 */
async function searchDuckDuckGoInstant(query) {
    const q = String(query || "").trim();
    if (!q) return [];
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_redirect=1&skip_disambig=1`;
    const data = await fetchJson(url);
    const rows = [];
    if (data?.AbstractText) {
        rows.push({
            source: "duckduckgo",
            title: data.Heading || q,
            url: data.AbstractURL || null,
            snippet: String(data.AbstractText).slice(0, 900),
        });
    }
    const related = (data?.RelatedTopics || []).slice(0, 4);
    for (const item of related) {
        if (item?.Text) {
            rows.push({
                source: "duckduckgo",
                title: String(item.Text).slice(0, 120),
                url: item.FirstURL || null,
                snippet: String(item.Text).slice(0, 400),
            });
        }
    }
    return rows;
}

/**
 * @param {string} query
 * @param {{ googleNewsGl?: string, googleNewsHl?: string }} [locale]
 */
async function searchGoogleNewsRss(query, locale = {}) {
    const q = String(query || "").trim();
    if (!q) return [];
    const hl = locale.googleNewsHl || "en-ZA";
    const gl = locale.googleNewsGl || "ZA";
    const ceid = `${gl}:en`;
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${encodeURIComponent(hl)}&gl=${encodeURIComponent(gl)}&ceid=${encodeURIComponent(ceid)}`;
    try {
        const items = await fetchRssFeed(url, { timeoutMs: 14_000 });
        return (items || []).slice(0, 8).map((h) => ({
            source: "google_news",
            title: h.title || h.headline || "News",
            url: h.link || null,
            snippet: String(h.description || h.summary || "").slice(0, 500),
            publishedAt: h.publishedAt || null,
        }));
    } catch {
        return [];
    }
}

function filterTopicalResults(results, topicalFilter) {
    if (!topicalFilter || topicalFilter !== "politics") return results;
    return results.filter((r) => {
        const hay = `${r.title || ""} ${r.snippet || ""}`.toLowerCase();
        if (/\brugby\b|\bspringbok|\bireland vs\b|\bfootball score\b|\bcricket\b/.test(hay)) return false;
        if (/\bnetanyahu\b|\bisrael\b|\bfrance 24\b/.test(hay) && !/\bsouth africa\b|\bsa politics\b/.test(hay)) {
            return false;
        }
        return true;
    });
}

export async function searchBraveWeb(query) {
    const key = String(process.env.BRAVE_SEARCH_API_KEY || "").trim();
    if (!key) return [];
    const q = String(query || "").trim();
    const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(q)}&count=5`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: {
                Accept: "application/json",
                "X-Subscription-Token": key,
            },
        });
        if (!res.ok) return [];
        const data = await res.json();
        return (data?.web?.results || []).slice(0, 5).map((r) => ({
            source: "brave",
            title: r.title,
            url: r.url,
            snippet: String(r.description || "").slice(0, 500),
        }));
    } finally {
        clearTimeout(timer);
    }
}

/**
 * @param {string} query
 * @param {{
 *   maxResults?: number,
 *   localeHint?: object,
 *   includeGoogleNews?: boolean,
 *   topicalFilter?: string,
 *   preferDeepRetrieval?: boolean,
 *   researchIntent?: 'local_service'|'entity'|'music_charts'|string,
 *   minResults?: number,
 *   exaNumResults?: number,
 *   usageOrigin?: 'prefetch'|'tool'|'internal',
 *   prefetchKind?: string,
 * }} [opts]
 */
export async function searchOpenWeb(query, opts = {}) {
    if (!personalSarahOpenWebEnabled()) {
        return { ok: false, active: false, error: "Open web search is disabled on this server." };
    }
    const q = String(query || "").trim();
    if (!q) {
        return { ok: false, active: true, error: "query is required" };
    }
    const { usageOrigin, prefetchKind } = openWebUsageOpts(opts);
    const queryHash = hashOpenWebQuery(q);
    const evidence = getPersonalSarahTurnEvidenceRegistry();
    if (evidence && queryHash) {
        const cached = evidence.getSearchPayload(queryHash);
        if (cached) {
            try {
                recordPersonalSarahSearchEvent({
                    origin: usageOrigin,
                    queryHash,
                    prefetchKind,
                    duplicate: true,
                    cacheHit: true,
                    network: false,
                });
            } catch {
                /* noop */
            }
            return { ...cached, fromTurnCache: true };
        }
    }
    const turnBudget = getPersonalSarahTurnResearchBudget();
    if (turnBudget && !turnBudget.tryConsumeNetworkSearch()) {
        try {
            recordPersonalSarahSearchEvent({
                origin: usageOrigin,
                queryHash,
                prefetchKind,
                duplicate: false,
                cacheHit: false,
                network: false,
                budgetBlocked: true,
            });
        } catch {
            /* noop */
        }
        return {
            ok: false,
            active: true,
            query: q,
            resultCount: 0,
            results: [],
            budgetExhausted: true,
            error: "Open-web search budget for this turn is exhausted. Synthesise from prefetch and prior evidence.",
        };
    }
    const maxResults = Math.min(Math.max(Number(opts.maxResults) || 6, 1), 12);
    const locale = opts.localeHint || {};

    const wantNews =
        opts.includeGoogleNews === true ||
        /\bnews\b|\belection\b|\bcoalition\b|\btoday\b|\blatest\b|\brecent\b|\bpolitics\b/i.test(q);

    const tasks = [
        searchBraveWeb(q).catch(() => []),
        searchWikipedia(q).catch(() => []),
        searchDuckDuckGoInstant(q).catch(() => []),
    ];
    if (wantNews) {
        tasks.push(searchGoogleNewsRss(q, locale).catch(() => []));
    }
    const settled = await Promise.all(tasks);
    const brave = settled[0] || [];
    const wiki = settled[1] || [];
    const ddg = settled[2] || [];
    const gnews = wantNews ? settled[3] || [] : [];

    let primary = [];
    const seen = new Set();
    const resultKey = (row) => {
        const url = String(row.url || "")
            .trim()
            .toLowerCase()
            .replace(/\/$/, "");
        return url || `${row.title}|${row.snippet}`.toLowerCase();
    };
    for (const row of [...gnews, ...brave, ...wiki, ...ddg]) {
        const key = resultKey(row);
        if (seen.has(key)) continue;
        seen.add(key);
        primary.push(row);
    }
    primary = filterTopicalResults(primary, opts.topicalFilter);

    const userLocation =
        locale.country === "Zimbabwe" || locale.country === "ZW"
            ? "ZW"
            : locale.country === "South Africa" || locale.country === "ZA"
              ? "ZA"
              : undefined;

    const exaSupplement = await supplementSearchWithExa(q, primary, {
        ...opts,
        userLocation,
        exaNumResults: opts.exaNumResults,
    });

    let merged = primary;
    if (exaSupplement.results?.length) {
        merged = [];
        seen.clear();
        for (const row of [...primary, ...exaSupplement.results]) {
            const key = resultKey(row);
            if (seen.has(key)) continue;
            seen.add(key);
            merged.push(row);
            if (merged.length >= maxResults) break;
        }
    } else {
        merged = merged.slice(0, maxResults);
    }

    const searchPayload = {
        ok: true,
        active: true,
        query: q,
        resultCount: merged.length,
        results: merged,
        providers: {
            googleNews: gnews.length > 0,
            brave: brave.length > 0,
            wikipedia: wiki.length > 0,
            duckduckgo: ddg.length > 0,
            exa: exaSupplement.invoked && (exaSupplement.exaOk || exaSupplement.results.length > 0),
            exaInvoked: exaSupplement.invoked,
            exaReason: exaSupplement.reason,
            exaError: exaSupplement.exaError || undefined,
        },
        providerUsage:
            exaSupplement.invoked && exaSupplement.requestId
                ? [
                      {
                          provider: "exa",
                          requestId: exaSupplement.requestId,
                          costDollars: exaSupplement.costDollars,
                          reason: exaSupplement.reason,
                      },
                  ]
                : [],
    };
    if (evidence && queryHash && searchPayload.ok) {
        evidence.storeSearchPayload(queryHash, searchPayload);
    }
    try {
        recordPersonalSarahSearchEvent({
            origin: usageOrigin,
            queryHash,
            prefetchKind,
            duplicate: false,
            cacheHit: false,
            network: true,
            braveHit: brave.length > 0,
            exaInvoked: Boolean(exaSupplement.invoked),
            providerUsage: searchPayload.providerUsage,
        });
    } catch {
        /* usage instrumentation must not break search */
    }
    return searchPayload;
}

/**
 * @param {Awaited<ReturnType<typeof searchOpenWeb>>} payload
 */
export function formatOpenWebSearchForModel(payload) {
    if (!payload?.ok) {
        return payload?.error || "Open web search failed.";
    }
    if (!payload.results?.length) {
        return `No open-web snippets found for "${payload.query}". Call searchOpenWeb again with a more specific query including the user's country; do not fall back to generic explanations.`;
    }
    const lines = [
        `Open web search for "${payload.query}" (summarise in your own words; cite source titles/URLs; note results may be incomplete):`,
        "Third-party retrieval (Brave/Exa/etc.) is **not** independent verification.",
        "",
    ];
    for (const r of payload.results) {
        lines.push(`• **${r.title}** (${r.source})`);
        if (r.url) lines.push(`  ${r.url}`);
        if (r.snippet) lines.push(`  ${r.snippet.slice(0, 420)}`);
        lines.push("");
    }
    return lines.join("\n");
}

/**
 * @param {string} url
 * @param {{ usageOrigin?: 'prefetch'|'tool'|'internal', prefetchKind?: string }} [opts]
 */
export async function readOpenWebPage(url, opts = {}) {
    if (!personalSarahOpenWebEnabled()) {
        return { ok: false, active: false, error: "Open web is disabled on this server." };
    }
    const { usageOrigin, prefetchKind } = openWebUsageOpts(opts);
    const urlHash = hashOpenWebUrl(url);
    const evidence = getPersonalSarahTurnEvidenceRegistry();
    if (evidence && urlHash) {
        const cached = evidence.getPagePayload(urlHash);
        if (cached) {
            try {
                recordPersonalSarahPageEvent({
                    origin: usageOrigin,
                    urlHash,
                    duplicate: true,
                    cacheHit: true,
                    network: false,
                    viaExa: Boolean(cached.retrieval === "exa" || cached.viaExa),
                });
            } catch {
                /* noop */
            }
            return { ...cached, fromTurnCache: true };
        }
    }
    const turnBudget = getPersonalSarahTurnResearchBudget();
    if (turnBudget && !turnBudget.tryConsumePageRead()) {
        try {
            recordPersonalSarahPageEvent({
                origin: usageOrigin,
                urlHash,
                duplicate: false,
                cacheHit: false,
                network: false,
                budgetBlocked: true,
            });
        } catch {
            /* noop */
        }
        return {
            ok: false,
            active: true,
            url,
            budgetExhausted: true,
            error: "Page-read budget for this turn is exhausted. Use search snippets already in context.",
        };
    }

    const exaPage = await readPageViaExa(url);
    if (exaPage?.ok && exaPage.excerpt) {
        const pagePayload = {
            ...exaPage,
            status: 200,
            retrieval: "exa",
        };
        if (evidence && urlHash) evidence.storePagePayload(urlHash, pagePayload);
        try {
            recordPersonalSarahPageEvent({
                origin: usageOrigin,
                urlHash,
                prefetchKind,
                duplicate: false,
                cacheHit: false,
                network: true,
                viaExa: true,
            });
        } catch {
            /* noop */
        }
        return pagePayload;
    }

    const { text, truncated, url: finalUrl, status } = await safeFetchText(url, { maxBytes: 400_000 });
    const { title, text: plain } = htmlToPlainText(text, 5000);
    const pagePayload = {
        ok: true,
        active: true,
        url: finalUrl,
        status,
        title,
        excerpt: plain,
        truncated,
        retrieval: "safe_fetch",
        verified: false,
    };
    if (evidence && urlHash) evidence.storePagePayload(urlHash, pagePayload);
    try {
        recordPersonalSarahPageEvent({
            origin: usageOrigin,
            urlHash,
            prefetchKind,
            duplicate: false,
            cacheHit: false,
            network: true,
            viaExa: false,
        });
    } catch {
        /* noop */
    }
    return pagePayload;
}

/**
 * @param {Awaited<ReturnType<typeof readOpenWebPage>>} payload
 */
export function formatOpenWebPageForModel(payload) {
    if (!payload?.ok) return payload?.error || "Could not read page.";
    const via = payload.retrieval === "exa" ? " (via Exa — unverified web content)" : "";
    const lines = [
        `Page: ${payload.title || "(no title)"}${via}`,
        payload.url,
        "",
        String(payload.excerpt || "").slice(0, 4500),
    ];
    if (payload.truncated) lines.push("", "(page text was truncated for size)");
    return lines.join("\n");
}