/**
 * SARAH-COST-05 — smarter pre-request credit estimates for chat gate.
 */
import { estimateSarahCredits } from "./sarahCreditEstimator.js";
import { classifyResearchDepth, limitsForResearchDepth } from "../sarah/personal/personalSarahResearchBudget.js";

/**
 * @param {string} message
 * @param {{ mode?: string }} [opts]
 */
export function estimatePersonalSarahChatGateCredits(message = "", opts = {}) {
    if (String(opts.mode || "").toLowerCase() === "work") {
        return estimateSarahCredits({ archetype: "WORK-STEP" });
    }
    const depth = classifyResearchDepth(message, []);
    const lim = limitsForResearchDepth(depth);
    const tokenByDepth = { light: 12_000, standard: 45_000, deep: 130_000 };
    const est = estimateSarahCredits({
        inputTokens: tokenByDepth[depth] || 45_000,
        outputTokens: depth === "deep" ? 3_500 : 1_200,
        toolRounds: Math.min(lim.maxToolRounds, 6),
        model: depth === "light" ? "gpt-4o-mini" : "gpt-4o-mini",
    });
    return { ...est, researchDepth: depth };
}