/**
 * Sarah News — skip LLM rewrites when wire facts unchanged (cost control).
 */
import { createHash } from "node:crypto";

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
/** @type {Map<string, { headline: string, articleBody: string, expires: number }>} */
const rewriteCache = new Map();

export function llmRewriteFingerprint(story = {}) {
    const headline = String(story.headline || "").trim();
    const facts = String(story.sourceDetail || story.summary || "").trim().slice(0, 6000);
    const payload = `${headline}\n${facts}`;
    return createHash("sha256").update(payload).digest("hex").slice(0, 24);
}

/**
 * @param {string} fp
 */
export function getCachedLlmRewrite(fp) {
    const hit = rewriteCache.get(fp);
    if (!hit || hit.expires <= Date.now()) {
        if (hit) rewriteCache.delete(fp);
        return null;
    }
    return { headline: hit.headline, articleBody: hit.articleBody };
}

/**
 * @param {string} fp
 * @param {{ headline: string, articleBody: string }} value
 * @param {number} [ttlMs]
 */
export function setCachedLlmRewrite(fp, value, ttlMs = DEFAULT_TTL_MS) {
    if (!fp || !value?.articleBody) return;
    rewriteCache.set(fp, {
        headline: value.headline,
        articleBody: value.articleBody,
        expires: Date.now() + ttlMs,
    });
}

export function clearSarahNewsLlmRewriteCacheForTests() {
    rewriteCache.clear();
}