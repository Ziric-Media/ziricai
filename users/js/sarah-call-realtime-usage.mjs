/**
 * SC-01G.1 — Browser copy of services/sarah/call/sarahCallRealtimeUsageCollector.js (keep in sync; parity tested).
 */

export const SARAH_CALL_USAGE_MAX_TOKENS = 25_000_000;

function finiteNonNegInt(n, max = SARAH_CALL_USAGE_MAX_TOKENS) {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 0) return null;
  if (v > max) return null;
  return Math.floor(v);
}

export function realtimeUsageToPayload(usage) {
  if (!usage || typeof usage !== 'object') return null;
  const input_tokens = finiteNonNegInt(usage.input_tokens);
  const output_tokens = finiteNonNegInt(usage.output_tokens);
  const inDet =
    usage.input_token_details && typeof usage.input_token_details === 'object'
      ? usage.input_token_details
      : {};
  const outDet =
    usage.output_token_details && typeof usage.output_token_details === 'object'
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

/** @returns {ReturnType<typeof realtimeUsageToPayload>} Client-side only; server validates on /end. */
export function realtimeUsagePayloadForEndCall(collector) {
  return collector?.toRealtimeUsagePayload?.() || null;
}

export function createSarahCallRealtimeUsageCollector() {
  const seenResponseIds = new Set();
  const seenEventIds = new Set();
  let latestUsage = null;
  let latestTotalTokens = -1;

  return {
    ingestRealtimeServerEvent(ev) {
      const type = String(ev?.type || '');
      if (type !== 'response.done' && type !== 'response.completed') return;

      const eventId = String(ev?.event_id || '').trim();
      if (eventId && seenEventIds.has(eventId)) return;
      if (eventId) seenEventIds.add(eventId);

      const response = ev?.response;
      if (!response || typeof response !== 'object') return;

      const responseId = String(response.id || '').trim();
      if (responseId && seenResponseIds.has(responseId)) return;

      const usage = response.usage;
      if (!usage || typeof usage !== 'object') return;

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

    toRealtimeUsagePayload() {
      return realtimeUsageToPayload(latestUsage);
    },
  };
}