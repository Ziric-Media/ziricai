/**
 * Hybrid usage — attach module + tier metadata for cost attribution (COST-01 extension).
 */
import { estimateChatCostUsd } from "./hybridModelCatalog.js";

/**
 * @param {object} [base]
 * @param {{ module: string, intelligenceTier?: string, routing?: string, modelId: string, inputTokens?: number, outputTokens?: number }} row
 */
export function buildHybridUsageRow(base = {}, row) {
    const usd = estimateChatCostUsd({
        modelId: row.modelId,
        inputTokens: row.inputTokens || 0,
        outputTokens: row.outputTokens || 0,
    });
    return {
        ...base,
        capabilityModule: row.module,
        intelligenceTier: row.intelligenceTier || null,
        modelRouting: row.routing || null,
        modelId: row.modelId,
        estimatedUsd: usd,
        inputTokens: row.inputTokens || 0,
        outputTokens: row.outputTokens || 0,
    };
}