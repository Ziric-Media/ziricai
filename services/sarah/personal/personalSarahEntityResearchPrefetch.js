/**
 * SWI — named public figures, ministries, podcasts: multi-query search + optional page deep-read before the model replies.
 */
import {
    formatOpenWebPageForModel,
    personalSarahOpenWebEnabled,
    readOpenWebPage,
    searchOpenWeb,
} from "../openWeb/openWebSearchService.js";
import { formatOpenWebSearchForPersonalSarah } from "./personalSarahConversationVoice.js";
import { resolvePersonalSarahUserLocale } from "./personalSarahUserLocale.js";
import {
    expandEntityResearchQueries,
    messageLooksLikeEntityResearch,
    pickDeepReadUrls,
} from "../openWeb/entityResearchQueryExpansion.js";
import { shouldPrefetchLocalAffairs } from "./personalSarahLocalAffairsPrefetch.js";
import { prefetchOpenWebOpts } from "./personalSarahOpenWebUsageOpts.js";

export function shouldPrefetchEntityResearch(message = "", history = [], ctx = {}) {
    if (!personalSarahOpenWebEnabled()) return false;
    if (shouldPrefetchLocalAffairs(message, history, ctx)) return false;
    return messageLooksLikeEntityResearch(message);
}

/**
 * @param {object} ctx
 * @param {string} message
 */
export async function buildEntityResearchPrefetchBlock(ctx, message) {
    const locale = resolvePersonalSarahUserLocale(ctx);
    const queries = expandEntityResearchQueries(message, locale);
    const primary = queries[0] || String(message || "").trim().slice(0, 160);

    const payloads = await Promise.all(
        queries.map((q) =>
            searchOpenWeb(q, {
                maxResults: 8,
                localeHint: locale,
                includeGoogleNews: true,
                preferDeepRetrieval: true,
                researchIntent: "entity",
                ...prefetchOpenWebOpts("entity_research"),
            }).catch(() => ({ results: [], resultCount: 0, query: q }))
        )
    );

    const merged = {
        ok: true,
        active: true,
        query: primary,
        resultCount: 0,
        results: [],
        queriesUsed: queries,
    };
    const seen = new Set();
    for (const p of payloads) {
        for (const r of p.results || []) {
            const key = `${r.title}|${r.url}`;
            if (seen.has(key)) continue;
            seen.add(key);
            merged.results.push(r);
        }
    }
    merged.resultCount = merged.results.length;

    const deepUrls = pickDeepReadUrls(merged.results);
    const pageExcerpts = [];
    for (const url of deepUrls) {
        try {
            const page = await readOpenWebPage(url, prefetchOpenWebOpts("entity_research"));
            if (page?.ok && page.excerpt) {
                pageExcerpts.push(formatOpenWebPageForModel(page));
            }
        } catch {
            /* skip */
        }
    }

    const lines = [
        "ENTITY RESEARCH PREFETCH — the user asked about a **named person, organisation, ministry, or public figure**.",
        "You **must** answer with specific facts from the research below (role, dates, initiatives, podcast names, etc.).",
        "Do **not** say you lack information or ask the user to supply a biography when snippets or page excerpts appear below.",
        "If evidence is thin, say what you searched and what is still unverified — never replace research with generic textbook filler.",
        "Voice rules still apply in the user-facing reply (intimate adviser tone; no raw URL list in voice mode).",
        "",
        `Queries run (${queries.length}): ${queries.map((q) => `"${q}"`).join("; ")}`,
        "",
        formatOpenWebSearchForPersonalSarah(merged),
    ];

    if (pageExcerpts.length) {
        lines.push("", "DEEP PAGE EXCERPTS (internal — synthesise facts, do not dump URLs in voice):", "");
        for (const ex of pageExcerpts) {
            lines.push(ex.slice(0, 3500), "", "---", "");
        }
    }

    return {
        queries,
        resultCount: merged.resultCount,
        deepReadCount: pageExcerpts.length,
        block: lines.join("\n"),
    };
}