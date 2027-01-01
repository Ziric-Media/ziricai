/**
 * SC-03 — Sarah Call feature configuration.
 */

export function sarahCallEnabled() {
    return String(process.env.SARAH_CALL_ENABLED || "true").toLowerCase() !== "false";
}

export function sarahCallRealtimeAvailable() {
    return Boolean(String(process.env.OPENAI_API_KEY || "").trim());
}

export function getSarahCallConfig() {
    const maxDurationSec = Math.min(
        Math.max(Number(process.env.SARAH_CALL_MAX_DURATION_SEC) || 3600, 60),
        7200
    );
    const warnAtPercent = Math.min(Math.max(Number(process.env.SARAH_CALL_WARN_PERCENT) || 80, 50), 99);
    const realtimeProviderTools =
        String(process.env.SARAH_CALL_REALTIME_PROVIDER_TOOLS || "false").toLowerCase() === "true";
    return {
        enabled: sarahCallEnabled(),
        realtimeAvailable: sarahCallRealtimeAvailable(),
        realtimeProviderTools: realtimeProviderTools && sarahCallRealtimeAvailable(),
        maxDurationSec,
        warnAtPercent,
        maxConcurrentPerUid: 1,
        model: String(process.env.SARAH_CALL_REALTIME_MODEL || "gpt-realtime-2.1").trim(),
        voice: String(process.env.SARAH_CALL_VOICE || "marin").trim(),
        transcriptRetentionDays: Math.min(Math.max(Number(process.env.SARAH_CALL_TRANSCRIPT_RETENTION_DAYS) || 365, 7), 3650),
    };
}