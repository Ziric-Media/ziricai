/**
 * PSI-01 — Personal Sarah model selection (tier + ops overrides).
 */

export const PERSONAL_SARAH_DEFAULT_MODEL = "gpt-4o-mini";
export const PERSONAL_SARAH_PREMIUM_MODEL_FALLBACK = "gpt-4o";

/**
 * @param {{ entitlements?: { sarahLimits?: { premiumModels?: boolean } } }} [opts]
 * @returns {{ modelId: string, tier: "ops_override" | "premium" | "default", maxCompletionTokens: number }}
 */
export function resolvePersonalSarahModelPolicy(opts = {}) {
    const maxCompletionTokens = Math.min(
        Math.max(Number(process.env.PERSONAL_SARAH_MAX_COMPLETION_TOKENS) || 2048, 256),
        4096
    );

    const globalOverride = String(process.env.OPENAI_MODEL || "").trim();
    if (globalOverride) {
        return { modelId: globalOverride, tier: "ops_override", maxCompletionTokens };
    }

    const premiumEligible =
        Boolean(opts.entitlements?.sarahLimits?.premiumModels) ||
        String(process.env.PERSONAL_SARAH_ALL_PREMIUM || "").toLowerCase() === "true";

    if (premiumEligible) {
        const premium = String(
            process.env.PERSONAL_SARAH_PREMIUM_MODEL || PERSONAL_SARAH_PREMIUM_MODEL_FALLBACK
        ).trim();
        return { modelId: premium, tier: "premium", maxCompletionTokens };
    }

    const defaultModel = String(process.env.PERSONAL_SARAH_DEFAULT_MODEL || PERSONAL_SARAH_DEFAULT_MODEL).trim();
    return { modelId: defaultModel, tier: "default", maxCompletionTokens };
}

/** @deprecated use resolvePersonalSarahModelPolicy */
export function resolvePersonalSarahModelId(opts = {}) {
    return resolvePersonalSarahModelPolicy(opts).modelId;
}