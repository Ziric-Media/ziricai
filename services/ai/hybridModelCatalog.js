/**
 * Hybrid intelligence — central OpenAI model catalogue (env-overridable).
 *
 * Pricing snapshot source: OpenAI API docs / llms-models-pricing.txt (fetched 2026-12-17).
 * Verify in production before billing commitments; override via env without code changes.
 */
import { bootstrapEnv } from "../env/startupEnv.js";

bootstrapEnv();

/** @typedef {'economy'|'everyday'|'advanced'} IntelligenceTier */

export const INTELLIGENCE_TIER = Object.freeze({
    ECONOMY: "economy",
    EVERYDAY: "everyday",
    ADVANCED: "advanced",
});

/**
 * Verified chat / vision model pricing — USD per 1M tokens (standard tier).
 * @type {Record<string, { inputPer1M: number, cachedInputPer1M: number|null, outputPer1M: number, contextTokens: number|null, verifiedAt: string, docNote: string }>}
 */
export const VERIFIED_CHAT_MODEL_PRICING = Object.freeze({
    "gpt-4o-mini": {
        inputPer1M: 0.15,
        cachedInputPer1M: 0.075,
        outputPer1M: 0.6,
        contextTokens: 128_000,
        verifiedAt: "2026-12-17",
        docNote: "https://developers.openai.com/api/docs/models/gpt-4o-mini",
    },
    "gpt-4o": {
        inputPer1M: 2.5,
        cachedInputPer1M: 1.25,
        outputPer1M: 10,
        contextTokens: 128_000,
        verifiedAt: "2026-12-17",
        docNote: "https://developers.openai.com/api/docs/models/gpt-4o",
    },
    "gpt-4.1-mini": {
        inputPer1M: 0.4,
        cachedInputPer1M: 0.1,
        outputPer1M: 1.6,
        contextTokens: 1_047_576,
        verifiedAt: "2026-12-17",
        docNote: "OpenAI pricing table — gpt-4.1-mini",
    },
});

/** Verified Realtime API text-token pricing (audio billed separately in many plans). */
export const VERIFIED_REALTIME_MODEL_PRICING = Object.freeze({
    "gpt-4o-realtime-preview-2024-12-17": {
        inputPer1M: 5,
        cachedInputPer1M: 2.5,
        outputPer1M: 20,
        verifiedAt: "2026-12-17",
    },
    "gpt-4o-mini-realtime-preview-2024-12-17": {
        inputPer1M: 0.6,
        cachedInputPer1M: 0.3,
        outputPer1M: 2.4,
        verifiedAt: "2026-12-17",
    },
});

const REALTIME_FALLBACK_IDS = [
    "gpt-realtime-2.1",
    "gpt-realtime-2.1-mini",
    "gpt-4o-realtime-preview-2024-12-17",
    "gpt-4o-realtime-preview-2025-06-03",
    "gpt-4o-mini-realtime-preview-2024-12-17",
];

function envModel(name, fallback) {
    const v = String(process.env[name] || "").trim();
    return v || fallback;
}

/**
 * @returns {{ economy: string, everyday: string, advanced: string, opsOverride: string|null }}
 */
export function getTierModelIds() {
    const economyDefault = envModel("PERSONAL_SARAH_DEFAULT_MODEL", "gpt-4o-mini");
    return {
        economy: envModel("ZIRIC_AI_ECONOMY_MODEL", economyDefault),
        everyday: envModel("ZIRIC_AI_EVERYDAY_MODEL", economyDefault),
        advanced: envModel(
            "ZIRIC_AI_ADVANCED_MODEL",
            envModel("PERSONAL_SARAH_PREMIUM_MODEL", "gpt-4o")
        ),
        opsOverride: String(process.env.OPENAI_MODEL || "").trim() || null,
    };
}

/**
 * @param {IntelligenceTier} tier
 */
export function modelIdForIntelligenceTier(tier) {
    const ids = getTierModelIds();
    if (tier === INTELLIGENCE_TIER.ECONOMY) return ids.economy;
    if (tier === INTELLIGENCE_TIER.ADVANCED) return ids.advanced;
    return ids.everyday;
}

/**
 * Sarah Call Realtime — env primary first, then verified fallbacks (never exposes API key).
 */
export function getRealtimeModelCandidates() {
    const primary =
        String(process.env.SARAH_CALL_REALTIME_MODEL || "").trim() || "gpt-realtime-2.1";
    const list = [];
    if (primary) list.push(primary);
    for (const id of REALTIME_FALLBACK_IDS) {
        if (!list.includes(id)) list.push(id);
    }
    return list;
}

/**
 * @param {string} modelId
 */
export function pricingForChatModel(modelId) {
    const base = String(modelId || "").replace(/-2024.*$/, "").trim();
    return (
        VERIFIED_CHAT_MODEL_PRICING[modelId] ||
        VERIFIED_CHAT_MODEL_PRICING[base] ||
        null
    );
}

/**
 * Rough USD estimate from token counts (chat models only).
 * @param {{ modelId: string, inputTokens?: number, outputTokens?: number, cachedInputTokens?: number }}
 */
export function estimateChatCostUsd({ modelId, inputTokens = 0, outputTokens = 0, cachedInputTokens = 0 }) {
    const row = pricingForChatModel(modelId);
    if (!row) return null;
    const billableInput = Math.max(0, inputTokens - cachedInputTokens);
    const cached = cachedInputTokens;
    return (
        (billableInput / 1_000_000) * row.inputPer1M +
        (cached / 1_000_000) * (row.cachedInputPer1M ?? row.inputPer1M) +
        (outputTokens / 1_000_000) * row.outputPer1M
    );
}

/**
 * @param {string} modelId
 */
export function pricingForRealtimeModel(modelId) {
    const id = String(modelId || "").trim();
    return VERIFIED_REALTIME_MODEL_PRICING[id] || null;
}

/**
 * USD estimate from provider-reported Realtime **text** token counts only (verified pricing rows).
 * Audio tokens are stored separately; do not infer audio cost without verified rates.
 * @param {{ modelId: string, inputTokens?: number, outputTokens?: number, cachedInputTokens?: number }}
 */
export function estimateRealtimeCostUsd({ modelId, inputTokens = 0, outputTokens = 0, cachedInputTokens = 0 }) {
    const row = pricingForRealtimeModel(modelId);
    if (!row) return null;
    if (inputTokens <= 0 && outputTokens <= 0) return null;
    const billableInput = Math.max(0, inputTokens - cachedInputTokens);
    const cached = cachedInputTokens;
    return (
        (billableInput / 1_000_000) * row.inputPer1M +
        (cached / 1_000_000) * (row.cachedInputPer1M ?? row.inputPer1M) +
        (outputTokens / 1_000_000) * row.outputPer1M
    );
}

export function getHybridCatalogSummary() {
    return {
        tierModelIds: getTierModelIds(),
        realtimeCandidates: getRealtimeModelCandidates(),
        verifiedChatModels: Object.keys(VERIFIED_CHAT_MODEL_PRICING),
    };
}