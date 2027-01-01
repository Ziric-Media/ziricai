/**
 * SARAH-COST-04 — signals for simple-turn economy routing (shared with hybrid router).
 */

const SIMPLE_TURN_RE =
    /^(hi|hello|hey|thanks|thank you|ok|okay|cool|great|yes|no|sure|good morning|good evening|good night)\b[!.,?\s]*$/i;

/**
 * @param {string} message
 * @param {Array<{ role?: string, content?: string }>} [history]
 * @param {{ researchDepth?: string }} [opts]
 */
export function isSimplePersonalSarahTurn(message = "", history = [], opts = {}) {
    const text = String(message || "").trim();
    if (!text || text.length > 80) return false;
    if (opts.researchDepth === "deep" || opts.researchDepth === "standard") return false;
    if ((history || []).length > 4) return false;
    if (SIMPLE_TURN_RE.test(text)) return true;
    if (text.length < 22 && !/\b(search|chart|news|remind|document|work|who|what|where|how)\b/i.test(text)) {
        return true;
    }
    return false;
}