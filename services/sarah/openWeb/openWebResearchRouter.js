/**
 * SWI-WEB-EXA-01 — selective Exa supplementation behind searchOpenWeb / readOpenWebPage.
 */
import { exaEnabled, exaSearchWeb, exaGetContentsForUrls } from "./exaResearchProvider.js";
import { messageLooksLikeLocalServiceDiscovery } from "./localServiceQueryExpansion.js";
import { messageLooksLikeEntityResearch } from "./entityResearchQueryExpansion.js";
import { messageLooksLikeMusicIntelligence } from "./musicIntelligenceQueryExpansion.js";

const LOCAL_PRICING_SIGNAL =
    /\bhow much\b|\bprice\b|\bpricing\b|\bcost\b|\busd\b|\br\d{2,}\b|\bharare\b|\bbraiding\b|\bsalon\b|\bdna\b|\bpaternity\b/i;

const PRICE_EVIDENCE_SIGNAL = /\busd\b|\$\s*\d|\bprice\b|\bcost\b|\b\d+\s*(usd|dollars?)\b/i;

const ENTITY_EVIDENCE_SIGNAL =
    /\bminister\b|\bministry\b|\bbiograph|\bpodcast\b|\bgovernment\b|\.gov\b|itu\.int|wikipedia/i;

/**
 * @param {string} query
 * @param {{ researchIntent?: string }} [opts]
 */
export function queryWantsLocalServiceOrPricing(query = "", opts = {}) {
    if (opts.researchIntent === "local_service") return true;
    return messageLooksLikeLocalServiceDiscovery(query);
}

/**
 * @param {string} query
 * @param {{ researchIntent?: string }} [opts]
 */
export function queryWantsEntityDeepResearch(query = "", opts = {}) {
    if (opts.researchIntent === "entity") return true;
    return messageLooksLikeEntityResearch(query);
}

/**
 * @param {string} query
 * @param {{ researchIntent?: string }} [opts]
 */
export function queryWantsMusicChartResearch(query = "", opts = {}) {
    if (opts.researchIntent === "music_charts") return true;
    return messageLooksLikeMusicIntelligence(query);
}

/**
 * @param {string} query
 * @param {object[]} results
 */
export function webResultsInsufficient(query, results = [], opts = {}) {
    const rows = Array.isArray(results) ? results : [];
    const minResults = Number(opts.minResults) > 0 ? Number(opts.minResults) : 2;
    if (rows.length < minResults) return true;
    const indexRows = rows.filter((r) => r.source === "brave" || r.source === "exa");
    if (LOCAL_PRICING_SIGNAL.test(query) && indexRows.length === 0) return true;
    return false;
}

/**
 * @param {string} query
 * @param {object[]} results
 */
export function webResultsLookIrrelevant(query = "", results = []) {
    const hay = results
        .map((r) => `${r.title || ""} ${r.snippet || ""} ${(r.highlights || []).join(" ")}`)
        .join(" ")
        .toLowerCase();
    const q = String(query || "").toLowerCase();

    if (LOCAL_PRICING_SIGNAL.test(q)) {
        if (/\b(how much|price|pricing|cost|usd)\b/.test(q) && !PRICE_EVIDENCE_SIGNAL.test(hay)) {
            return true;
        }
        const tokens = q.split(/\s+/).filter((w) => w.length > 4 && !/^(where|harare|zimbabwe|testing|much|does)$/.test(w));
        if (tokens.length >= 2) {
            const matched = tokens.filter((t) => hay.includes(t)).length;
            if (matched < Math.min(2, tokens.length)) return true;
        }
    }

    if (messageLooksLikeEntityResearch(query)) {
        if (!ENTITY_EVIDENCE_SIGNAL.test(hay)) {
            const nameChunk = q.match(/\b(?:who is|tell me about)\s+(.+)/i)?.[1]?.split(/[?.!]/)[0]?.trim();
            if (nameChunk) {
                const parts = nameChunk.toLowerCase().split(/\s+/).filter((p) => p.length > 3);
                if (parts.length && !parts.some((p) => hay.includes(p))) return true;
            }
        }
    }
    return false;
}

/**
 * Decide whether to call Exa search for this query/result set.
 * Brave may return rows and Exa can still run (insufficient/irrelevant/local/entity/deep).
 *
 * @param {string} query
 * @param {object[]} primaryResults
 * @param {object} [opts]
 * @returns {{ invoke: boolean, reason: string }}
 */
export function shouldInvokeExaSearch(query = "", primaryResults = [], opts = {}) {
    if (!exaEnabled()) {
        return { invoke: false, reason: "exa_disabled" };
    }
    if (opts.preferDeepRetrieval === true) {
        return { invoke: true, reason: "deep_retrieval" };
    }
    if (queryWantsLocalServiceOrPricing(query, opts)) {
        return { invoke: true, reason: "local_service_or_pricing" };
    }
    if (queryWantsMusicChartResearch(query, opts)) {
        return { invoke: true, reason: "music_charts" };
    }
    if (queryWantsEntityDeepResearch(query, opts)) {
        return { invoke: true, reason: "entity_research" };
    }
    if (webResultsInsufficient(query, primaryResults, opts)) {
        return { invoke: true, reason: "insufficient_results" };
    }
    if (webResultsLookIrrelevant(query, primaryResults)) {
        return { invoke: true, reason: "irrelevant_results" };
    }
    return { invoke: false, reason: "not_needed" };
}

/**
 * @param {object[]} primary
 * @param {object[]} exaRows
 * @param {number} maxResults
 */
export function mergeSearchResults(primary = [], exaRows = [], maxResults = 6) {
    const merged = [];
    const seen = new Set();
    const push = (row) => {
        const url = String(row.url || "")
            .trim()
            .toLowerCase()
            .replace(/\/$/, "");
        const key = url || `${String(row.title || "").toLowerCase()}|${String(row.snippet || "").slice(0, 80)}`;
        if (seen.has(key)) return;
        seen.add(key);
        merged.push(row);
    };
    for (const row of primary) push(row);
    for (const row of exaRows) push(row);
    return merged.slice(0, maxResults);
}

/**
 * @param {string} query
 * @param {object[]} primaryResults
 * @param {object} [opts]
 */
export async function supplementSearchWithExa(query, primaryResults, opts = {}) {
    const decision = shouldInvokeExaSearch(query, primaryResults, opts);
    if (!decision.invoke) {
        return {
            results: [],
            invoked: false,
            reason: decision.reason,
            requestId: null,
            costDollars: null,
        };
    }
    const exa = await exaSearchWeb(query, {
        numResults: opts.exaNumResults,
        userLocation: opts.userLocation,
    });
    return {
        results: exa.ok ? exa.results : [],
        invoked: true,
        reason: decision.reason,
        requestId: exa.requestId || null,
        costDollars: exa.costDollars ?? null,
        exaOk: exa.ok,
        exaError: exa.ok ? null : exa.error,
        exaCode: exa.code || null,
    };
}

/**
 * @param {string} url
 */
export async function readPageViaExa(url) {
    if (!exaEnabled()) return null;
    let safeUrl;
    try {
        safeUrl = assertSafePublicHttpsUrl(url);
    } catch {
        return null;
    }
    const pack = await exaGetContentsForUrls([safeUrl]);
    if (!pack.ok || !pack.pages?.length) return null;
    const page = pack.pages.find((p) => p.ok && p.excerpt) || pack.pages[0];
    if (!page?.excerpt) return null;
    return {
        ok: true,
        active: true,
        url: page.url || safeUrl,
        title: page.title,
        excerpt: page.excerpt,
        publishedAt: page.publishedAt || null,
        truncated: page.truncated || false,
        retrieval: "exa",
        verified: false,
        providerMeta: page.providerMeta,
    };
}

// Re-export for tests that validate URL gate before Exa
export { assertSafePublicHttpsUrl } from "./openWebSafeFetch.js";