/**
 * SWI-MUSIC — chart / trending music prefetch (multi-query + optional deep read).
 */
import {
    formatOpenWebPageForModel,
    personalSarahOpenWebEnabled,
    readOpenWebPage,
    searchOpenWeb,
} from "../openWeb/openWebSearchService.js";
import { formatOpenWebSearchForPersonalSarah } from "./personalSarahConversationVoice.js";
import { resolvePersonalSarahUserLocale } from "./personalSarahUserLocale.js";
import { recentUserConversationBlob, shouldPrefetchLocalAffairs } from "./personalSarahLocalAffairsPrefetch.js";
import {
    expandMusicIntelligenceQueries,
    messageLooksLikeMusicIntelligence,
    pickMusicChartDeepReadUrls,
} from "../openWeb/musicIntelligenceQueryExpansion.js";
import { prefetchOpenWebOpts } from "./personalSarahOpenWebUsageOpts.js";

export function shouldPrefetchMusicIntelligence(message = "", history = [], ctx = {}) {
    if (!personalSarahOpenWebEnabled()) return false;
    if (shouldPrefetchLocalAffairs(message, history, ctx)) return false;
    const blob = recentUserConversationBlob(history, message);
    return messageLooksLikeMusicIntelligence(message, blob);
}

/**
 * @param {object} ctx
 * @param {string} message
 * @param {Array<{ role?: string, content?: string }>} history
 */
export async function buildMusicIntelligencePrefetchBlock(ctx, message, history = []) {
    const locale = resolvePersonalSarahUserLocale(ctx);
    const blob = recentUserConversationBlob(history, message);
    const { queries, gospelFocus } = expandMusicIntelligenceQueries(message, locale, blob);
    const primary = queries[0] || String(message || "").trim().slice(0, 160);

    const payloads = await Promise.all(
        queries.map((q) =>
            searchOpenWeb(q, {
                maxResults: 8,
                localeHint: locale,
                includeGoogleNews: true,
                preferDeepRetrieval: true,
                researchIntent: "music_charts",
                ...prefetchOpenWebOpts("music_intelligence"),
            }).catch(() => ({ results: [], resultCount: 0, query: q }))
        )
    );

    const merged = { results: [], resultCount: 0 };
    const seen = new Set();
    for (const p of payloads) {
        for (const r of p.results || []) {
            const key = `${r.url}|${r.title}`;
            if (seen.has(key)) continue;
            seen.add(key);
            merged.results.push(r);
        }
    }
    merged.resultCount = merged.results.length;

    const deepUrls = pickMusicChartDeepReadUrls(merged.results);
    const pageExcerpts = [];
    for (const url of deepUrls) {
        try {
            const page = await readOpenWebPage(url, prefetchOpenWebOpts("music_intelligence"));
            if (page?.ok && page.excerpt) {
                pageExcerpts.push(formatOpenWebPageForModel(page));
            }
        } catch {
            /* skip */
        }
    }

    const segment = gospelFocus ? "gospel / worship" : "mainstream";

    const lines = [
        `MUSIC CHART INTELLIGENCE PREFETCH — user asked about **current** Zimbabwe/Southern Africa music trends (${segment}).`,
        "This is **not** a request for historical fame alone. Lead with **who is charting or trending now**, named **songs**, and **platform + date + position** when research provides them.",
        "Structure your answer:",
        "- **Trending now:** artist — song — chart/platform — position or trend note — **as of [date]** (if known).",
        "- **Cross-check:** note when Apple Music vs YouTube vs gospel charts disagree.",
        "- **Confidence:** strong / moderate / limited based on how many sources agree.",
        "- **Do not** list Jah Prayzah, Winky D, Janet Manyowa, etc. as 'top of charts' without chart evidence in the research below.",
        "- **Do not invent** chart positions or streaming numbers.",
        "If research is thin, say which chart sources you tried and what was missing — not generic industry filler.",
        "Voice rules apply in the user reply; synthesise facts internally from snippets below.",
        "",
        `Queries run (${queries.length}): ${queries.map((q) => `"${q}"`).join("; ")}`,
        "",
        formatOpenWebSearchForPersonalSarah({
            ok: true,
            query: primary,
            resultCount: merged.resultCount,
            results: merged.results,
        }),
    ];

    if (pageExcerpts.length) {
        lines.push("", "CHART / INDUSTRY PAGE EXCERPTS (internal):", "");
        for (const ex of pageExcerpts) {
            lines.push(ex.slice(0, 3500), "", "---", "");
        }
    }

    if (merged.resultCount === 0) {
        lines.push("", "No chart snippets returned — call searchOpenWeb with Zimbabwe Apple Music / YouTube trending / gospel chart queries before answering.");
    }

    return {
        queries,
        gospelFocus,
        resultCount: merged.resultCount,
        deepReadCount: pageExcerpts.length,
        block: lines.join("\n"),
    };
}