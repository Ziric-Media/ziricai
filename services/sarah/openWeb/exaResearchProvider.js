/**
 * SWI-WEB-EXA-01 — Exa Search & Contents adapter (server-side only).
 * @see docs/architecture/SWI-WEB-EXA-01_PROVIDER_INTEGRATION.md
 */
import { assertSafePublicHttpsUrl } from "./openWebSafeFetch.js";

const EXA_SEARCH_URL = "https://api.exa.ai/search";
const EXA_CONTENTS_URL = "https://api.exa.ai/contents";

function exaExplicitlyDisabled() {
    return String(process.env.EXA_OPEN_WEB_ENABLED || "").toLowerCase() === "false";
}

export function exaEnabled() {
    if (exaExplicitlyDisabled()) return false;
    return Boolean(String(process.env.EXA_API_KEY || "").trim());
}

function exaTimeoutMs() {
    const n = Number(process.env.EXA_TIMEOUT_MS);
    if (Number.isFinite(n) && n >= 3_000) return Math.min(n, 25_000);
    return 14_000;
}

function exaMaxSearchResults() {
    const n = Number(process.env.EXA_SEARCH_MAX_RESULTS);
    if (Number.isFinite(n)) return Math.min(Math.max(n, 1), 8);
    return 5;
}

function exaMaxTextChars() {
    return 4_500;
}

function queryLogLabel(query = "") {
    const q = String(query || "").trim();
    if (q.length <= 48) return q;
    return `${q.slice(0, 48)}…`;
}

/**
 * @param {string} pathUrl
 * @param {object} body
 * @param {{ timeoutMs?: number, retryOnce?: boolean }} [opts]
 */
async function exaPost(pathUrl, body, opts = {}) {
    const key = String(process.env.EXA_API_KEY || "").trim();
    if (!key) {
        return { ok: false, error: "EXA_API_KEY not configured", code: "EXA_DISABLED" };
    }
    const timeoutMs = opts.timeoutMs ?? exaTimeoutMs();
    const attempt = async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const res = await fetch(pathUrl, {
                method: "POST",
                signal: controller.signal,
                headers: {
                    "Content-Type": "application/json",
                    "x-api-key": key,
                    Accept: "application/json",
                },
                body: JSON.stringify(body),
            });
            const data = await res.json().catch(() => ({}));
            if (res.status === 429) {
                return { ok: false, error: "Exa rate limited", code: "EXA_RATE_LIMIT", status: 429 };
            }
            if (!res.ok) {
                return {
                    ok: false,
                    error: String(data?.error || `Exa HTTP ${res.status}`),
                    code: "EXA_HTTP",
                    status: res.status,
                    requestId: data?.requestId || null,
                };
            }
            return {
                ok: true,
                data,
                requestId: data?.requestId || null,
                costDollars: data?.costDollars?.total ?? null,
            };
        } catch (err) {
            const aborted = err?.name === "AbortError";
            return {
                ok: false,
                error: aborted ? "Exa request timed out" : err?.message || "Exa request failed",
                code: aborted ? "EXA_TIMEOUT" : "EXA_NETWORK",
            };
        } finally {
            clearTimeout(timer);
        }
    };
    let out = await attempt();
    if (!out.ok && opts.retryOnce && out.code === "EXA_NETWORK") {
        out = await attempt();
    }
    return out;
}

/**
 * @param {object} row
 */
function mapExaSearchRow(row) {
    const highlights = Array.isArray(row?.highlights) ? row.highlights.filter(Boolean) : [];
    const text = String(row?.text || "").trim();
    const snippet =
        highlights.length > 0
            ? highlights.join(" ").slice(0, 900)
            : text.slice(0, 900) || String(row?.summary || "").slice(0, 900);
    return {
        source: "exa",
        title: String(row?.title || row?.url || "Result").slice(0, 300),
        url: row?.url || null,
        snippet,
        publishedAt: row?.publishedDate || null,
        highlights: highlights.slice(0, 6),
        providerMeta: {
            retrieval: "exa",
            verified: false,
            author: row?.author || null,
        },
    };
}

/**
 * @param {string} query
 * @param {{ numResults?: number, userLocation?: string }} [opts]
 */
export async function exaSearchWeb(query, opts = {}) {
    const q = String(query || "").trim();
    if (!q) return { ok: false, results: [], error: "query required" };
    const numResults = Math.min(opts.numResults ?? exaMaxSearchResults(), 8);
    const body = {
        query: q,
        type: "auto",
        numResults,
        contents: {
            highlights: { maxCharacters: 2_500 },
            text: { maxCharacters: exaMaxTextChars() },
        },
    };
    if (opts.userLocation) {
        body.userLocation = opts.userLocation;
    }
    const res = await exaPost(EXA_SEARCH_URL, body, { retryOnce: true });
    if (!res.ok) {
        if (process.env.NODE_ENV !== "test") {
            console.warn(
                "[openWeb:exa] search failed",
                res.code,
                "q:",
                queryLogLabel(q),
                res.requestId ? `id:${res.requestId}` : ""
            );
        }
        return { ok: false, results: [], error: res.error, code: res.code, requestId: res.requestId };
    }
    const rows = (res.data?.results || []).map(mapExaSearchRow).filter((r) => r.url || r.snippet);
    if (process.env.NODE_ENV !== "test" && rows.length) {
        console.info(
            "[openWeb:exa] search ok",
            `hits:${rows.length}`,
            res.costDollars != null ? `cost:$${res.costDollars}` : "",
            res.requestId ? `id:${res.requestId}` : "",
            "q:",
            queryLogLabel(q)
        );
    }
    return {
        ok: true,
        results: rows,
        requestId: res.requestId,
        costDollars: res.costDollars,
    };
}

/**
 * @param {string[]} urls — must already pass assertSafePublicHttpsUrl
 * @param {{ timeoutMs?: number }} [opts]
 */
export async function exaGetContentsForUrls(urls = [], opts = {}) {
    const safe = [];
    for (const raw of urls.slice(0, 3)) {
        try {
            safe.push(assertSafePublicHttpsUrl(raw));
        } catch {
            /* skip unsafe */
        }
    }
    if (!safe.length) {
        return { ok: false, pages: [], error: "No safe URLs to fetch" };
    }
    const body = {
        urls: safe,
        highlights: true,
        text: { maxCharacters: exaMaxTextChars() },
    };
    const res = await exaPost(EXA_CONTENTS_URL, body, { timeoutMs: opts.timeoutMs, retryOnce: true });
    if (!res.ok) {
        if (process.env.NODE_ENV !== "test") {
            console.warn("[openWeb:exa] contents failed", res.code, res.requestId ? `id:${res.requestId}` : "");
        }
        return { ok: false, pages: [], error: res.error, code: res.code, requestId: res.requestId };
    }
    const pages = (res.data?.results || []).map((row) => {
        const highlights = Array.isArray(row?.highlights) ? row.highlights.filter(Boolean) : [];
        const text = String(row?.text || "").trim();
        const excerpt =
            highlights.length > 0
                ? highlights.join("\n").slice(0, 5_000)
                : text.slice(0, 5_000);
        return {
            ok: Boolean(excerpt),
            url: row?.url || safe[0],
            title: row?.title || "",
            excerpt,
            publishedAt: row?.publishedDate || null,
            retrieval: "exa",
            verified: false,
            truncated: text.length > 5_000,
            providerMeta: {
                requestId: res.requestId,
                costDollars: res.costDollars,
            },
        };
    });
    return { ok: true, pages, requestId: res.requestId, costDollars: res.costDollars };
}