/**
 * SARAH-COST-04 — economy routing for simple turns (premium tier keeps complex on premium).
 * Selection delegated to hybridModelRouter (HYBRID-01).
 */
import { resolveHybridModelRoute, HYBRID_MODULE } from "../../ai/hybridModelRouter.js";
export { isSimplePersonalSarahTurn } from "./personalSarahTurnSignals.js";

/**
 * @param {{ modelId: string, tier: string, maxCompletionTokens: number }} modelPolicy
 * @param {string} message
 * @param {Array<{ role?: string, content?: string }>} [history]
 * @param {{ researchDepth?: string }} [opts]
 */
export function resolveTurnModelId(modelPolicy, message = "", history = [], opts = {}) {
  const route = resolveHybridModelRoute({
    module: HYBRID_MODULE.PERSONAL_SARAH,
    taskKind: "chat_turn",
    message,
    history,
    researchDepth: opts.researchDepth,
    modelPolicy,
    requiresTools: true,
  });
  return {
    modelId: route.modelId,
    routing: route.routing,
    intelligenceTier: route.intelligenceTier,
    routingReason: route.routingReason,
  };
}