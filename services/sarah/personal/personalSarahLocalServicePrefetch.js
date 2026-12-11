/**
 * SWI — local services, pricing, and provider discovery (multi-query + page read).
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
    expandLocalServiceQueries,
    messageLooksLikeLocalServiceDiscovery,
    pickLocalServiceDeepReadUrls,
} from "../openWeb/localServiceQueryExpansion.js";
import { messageLooksLikeEntityResearch } from "../openWeb/entityResearchQueryExpansion.js";
import { prefetchOpenWebOpts } from "./personalSarahOpenWebUsageOpts.js";

/**
 * @param {string} message
 * @param {Array<{ role?: string, content?: string }>} history
 * @param {object} ctx
 */
export function shouldPrefetchLocalServiceDiscovery(message = "", history = [], ctx = {}) {
    if (!personalSarahOpenWebEnabled()) return false;
    if (shouldPrefetchLocalAffairs(message, history, ctx)) return false;
    if (messageLooksLikeEntityResearch(message) && !/\bwhere can|\bhow much|\bplaces?\b/i.test(message)) {
        return false;
    }
    const blob = recentUserConversationBlob(history, message);
    return messageLooksLikeLocalServiceDiscovery(message, blob);
}

/**
 * @param {object} ctx
 * @param {string} message
 * @param {Array<{ role?: string, content?: string }>} history
 */
export async function buildLocalServicePrefetchBlock(ctx, message, history = []) {
    const locale = resolvePersonalSarahUserLocale(ctx);
    const blob = recentUserConversationBlob(history, message);
    const { queries, sensitive } = expandLocalServiceQueries(message, locale, blob);
    const primary = queries[0] || String(message || "").trim().slice(0, 160);

    const payloads = await Promise.all(
        queries.map((q) =>
            searchOpenWeb(q, {
                maxResults: 8,
                localeHint: locale,
                includeGoogleNews: false,
                preferDeepRetrieval: true,
                researchIntent: "local_service",
                ...prefetchOpenWebOpts("local_service"),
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

    const deepUrls = pickLocalServiceDeepReadUrls(merged.results);
    const pageExcerpts = [];
    for (const url of deepUrls) {
        try {
            const page = await readOpenWebPage(url, prefetchOpenWebOpts("local_service"));
            if (page?.ok && page.excerpt) {
                pageExcerpts.push(formatOpenWebPageForModel(page));
            }
        } catch {
            /* skip */
        }
    }

    const lines = [
        "LOCAL SERVICE DISCOVERY PREFETCH — the user asked **where to get a service, who provides it locally, or what it costs**.",
        "You **must** answer with **named providers** when the research below includes them: business or clinic name, area/street or address, contact/phone if present, **advertised prices with date or source** when found.",
        "Do **not** tell the user only to “contact laboratories” or “check locally” when specific names, addresses, or prices appear below.",
        "Do **not** invent providers, prices, or incomplete phrases (e.g. “first registered center known” without a full name).",
        "If snippets lack prices, say which providers you found and what is still unverified — list alternate queries you would need, not generic advice alone.",
        sensitive
            ? [
                  "",
                  "**Sensitive medical / DNA testing:** Distinguish **advertising** from **regulatory status**. When authoritative sources appear below (e.g. Health Professions Authority, Medical Laboratory Council), explain:",
                  "- collection site vs testing laboratory;",
                  "- whether results may be court- or immigration-grade;",
                  "- that the user should confirm accreditation, chain-of-custody, and where analysis is performed.",
                  "Never present a business listing alone as proof of full laboratory authorisation.",
              ].join("\n")
            : "",
        "Voice rules still apply (intimate adviser tone; no long raw URL dump in voice mode).",
        "",
        `Queries run (${queries.length}): ${queries.map((q) => `"${q}"`).join("; ")}`,
        "",
        formatOpenWebSearchForPersonalSarah(merged),
    ].filter(Boolean);

    if (pageExcerpts.length) {
        lines.push("", "DEEP PAGE EXCERPTS (internal — extract names, addresses, USD prices, dates, regulatory notes):", "");
        for (const ex of pageExcerpts) {
            lines.push(ex.slice(0, 3500), "", "---", "");
        }
    }

    if (merged.resultCount === 0) {
        lines.push(
            "",
            "SEARCH RETURNED NO SNIPPETS — call **searchOpenWeb** again with narrower provider or street names before giving up; do not answer from general knowledge alone.",
        );
    }

    return {
        queries,
        resultCount: merged.resultCount,
        deepReadCount: pageExcerpts.length,
        sensitive,
        block: lines.join("\n"),
    };
}