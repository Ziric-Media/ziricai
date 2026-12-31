/**
 * SC-01G.1 — OpenAI Realtime `response.done` usage capture (session-cumulative; do not sum responses).
 * @see https://platform.openai.com/docs/api-reference/realtime-server-events/response/done
 */

export const SARAH_CALL_USAGE_MAX_TOKENS = 25_000_000;

/**
 * @param {unknown} n
 */
function finiteNonNegInt(n, max = SARAH_CALL_USAGE_MAX_TOKENS) {
    const v = Number(n);
    if (!Number.isFinite(v) || v < 0) return null;
    if (v > max) return null;
    return Math.floor(v);
}

/**
 * @param {object} usage — OpenAI RealtimeResponseUsage
 */
export function realtimeUsageToPayload(usage) {
    if (!usage || typeof usage !== "object") return null;
    const input_tokens = finiteNonNegInt(usage.input_tokens);
    const output_tokens = finiteNonNegInt(usage.output_tokens);
    const inDet = usage.input_token_details && typeof usage.input_token_details === "object"
        ? usage.input_token_details
        : {};
    const outDet = usage.output_token_details && typeof usage.output_token_details === "object"
        ? usage.output_token_details
        : {};
    const inputAudio = finiteNonNegInt(inDet.audio_tokens);
    const inputText = finiteNonNegInt(inDet.text_tokens);
    const outputAudio = finiteNonNegInt(outDet.audio_tokens);
    const outputText = finiteNonNegInt(outDet.text_tokens);

    const hasText = (input_tokens ?? 0) > 0 || (output_tokens ?? 0) > 0;
    const hasAudio =
        (inputAudio ?? 0) > 0 ||
        (outputAudio ?? 0) > 0 ||
        (inputText ?? 0) > 0 ||
        (outputText ?? 0) > 0;
    if (!hasText && !hasAudio) return null;

    const payload = {
        input_tokens: input_tokens ?? 0,
        output_tokens: output_tokens ?? 0,
    };
    const input_token_details = {};
    const output_token_details = {};
    if (inputAudio != null) input_token_details.audio_tokens = inputAudio;
    if (inputText != null) input_token_details.text_tokens = inputText;
    if (outputAudio != null) output_token_details.audio_tokens = outputAudio;
    if (outputText != null) output_token_details.text_tokens = outputText;
    if (Object.keys(input_token_details).length) payload.input_token_details = input_token_details;
    if (Object.keys(output_token_details).length) payload.output_token_details = output_token_details;
    return payload;
}

export function createSarahCallRealtimeUsageCollector() {
    /** @type {Set<string>} */
    const seenResponseIds = new Set();
    /** @type {Set<string>} */
    const seenEventIds = new Set();
    /** @type {object|null} */
    let latestUsage = null;
    let latestTotalTokens = -1;

    return {
        /**
         * @param {object} ev — parsed oai-events JSON
         */
        ingestRealtimeServerEvent(ev) {
            const type = String(ev?.type || "");
            if (type !== "response.done" && type !== "response.completed") return;

            const eventId = String(ev?.event_id || "").trim();
            if (eventId && seenEventIds.has(eventId)) return;
            if (eventId) seenEventIds.add(eventId);

            const response = ev?.response;
            if (!response || typeof response !== "object") return;

            const responseId = String(response.id || "").trim();
            if (responseId && seenResponseIds.has(responseId)) return;

            const usage = response.usage;
            if (!usage || typeof usage !== "object") return;

            if (responseId) seenResponseIds.add(responseId);

            const total = Number(usage.total_tokens);
            if (Number.isFinite(total)) {
                if (total < latestTotalTokens) return;
                latestTotalTokens = total;
                latestUsage = usage;
                return;
            }
            if (!latestUsage) latestUsage = usage;
        },

        /** @returns {ReturnType<typeof realtimeUsageToPayload>} */
        toRealtimeUsagePayload() {
            return realtimeUsageToPayload(latestUsage);
        },

        getStats() {
            return {
                responseCount: seenResponseIds.size,
                eventCount: seenEventIds.size,
                latestTotalTokens: latestTotalTokens >= 0 ? latestTotalTokens : null,
            };
        },
    };
}

/** Strip client fields that must not influence server pricing or model. */
const FORBIDDEN_CLIENT_USAGE_KEYS = new Set([
    "model",
    "modelId",
    "estimatedProviderCostUsd",
    "estimatedUsd",
    "pricing",
    "realtimeModel",
]);

/**
 * Validate client `realtimeUsage` for POST /end. Returns normalized payload or null if unusable.
 * @param {object} [body]
 */
function rawUsageInRange(raw) {
    const top = ["input_tokens", "output_tokens", "inputTokens", "outputTokens"];
    for (const key of top) {
        if (raw[key] == null) continue;
        if (finiteNonNegInt(raw[key]) == null) return false;
    }
    for (const detKey of ["input_token_details", "inputTokenDetails", "output_token_details", "outputTokenDetails"]) {
        const det = raw[detKey];
        if (!det || typeof det !== "object") continue;
        for (const sub of ["audio_tokens", "text_tokens", "audioTokens", "textTokens"]) {
            if (det[sub] == null) continue;
            if (finiteNonNegInt(det[sub]) == null) return false;
        }
    }
    return true;
}

export function validateSarahCallRealtimeUsageFromBody(body = {}) {
    const raw = body?.realtimeUsage ?? body?.providerUsage;
    if (raw == null) return { payload: null, rejected: false };
    if (typeof raw !== "object" || Array.isArray(raw)) {
        return { payload: null, rejected: true, reason: "INVALID_USAGE_SHAPE" };
    }
    for (const key of Object.keys(raw)) {
        if (FORBIDDEN_CLIENT_USAGE_KEYS.has(key)) {
            return { payload: null, rejected: true, reason: "FORBIDDEN_USAGE_FIELD" };
        }
    }
    if (!rawUsageInRange(raw)) {
        return { payload: null, rejected: true, reason: "USAGE_OUT_OF_RANGE" };
    }
    const payload = realtimeUsageToPayload(raw);
    if (!payload) {
        return { payload: null, rejected: false, reason: null };
    }
    return { payload, rejected: false };
}