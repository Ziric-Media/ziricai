/**
 * SARAH-COST-04 — economy routing for simple turns (premium tier keeps complex on premium).
 */
import { PERSONAL_SARAH_DEFAULT_MODEL } from "./personalSarahModelPolicy.js";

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

/**
 * @param {{ modelId: string, tier: string, maxCompletionTokens: number }} modelPolicy
 * @param {string} message
 * @param {Array<{ role?: string, content?: string }>} [history]
 * @param {{ researchDepth?: string }} [opts]
 */
export function resolveTurnModelId(modelPolicy, message = "", history = [], opts = {}) {
    const base = modelPolicy.modelId;
    const tier = modelPolicy.tier;
    if (tier !== "premium" && tier !== "ops_override") {
        return { modelId: base, routing: "default" };
    }
    if (!isSimplePersonalSarahTurn(message, history, opts)) {
        return { modelId: base, routing: "premium" };
    }
    const economy = String(process.env.PERSONAL_SARAH_DEFAULT_MODEL || PERSONAL_SARAH_DEFAULT_MODEL).trim();
    return { modelId: economy, routing: "economy_simple_turn" };
}