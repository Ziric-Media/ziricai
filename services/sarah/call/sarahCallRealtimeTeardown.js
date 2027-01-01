/**
 * SC-01I — OpenAI Realtime call hangup (official API).
 * @see POST https://api.openai.com/v1/realtime/calls/{call_id}/hangup
 */
import { bootstrapEnv } from "../../env/startupEnv.js";

bootstrapEnv();

const HANGUP_URL = "https://api.openai.com/v1/realtime/calls";

/**
 * @param {string} sessionRef — Location header or call id from negotiate
 */
export function extractOpenAiRealtimeCallId(sessionRef) {
    const ref = String(sessionRef || "").trim();
    if (!ref) return null;
    const fromUrl = ref.match(/\/realtime\/calls\/([^/?#\s]+)/i);
    if (fromUrl?.[1]) return fromUrl[1];
    if (/^(call_|rtc_)/i.test(ref)) return ref;
    return null;
}

/**
 * Idempotent provider hangup. Does not throw on 404/already ended.
 * @param {string|null|undefined} sessionRef
 */
export async function hangupOpenAiRealtimeCall(sessionRef) {
    const callId = extractOpenAiRealtimeCallId(sessionRef);
    if (!callId) {
        return { ok: false, skipped: true, code: "NO_PROVIDER_CALL_ID" };
    }
    const apiKey = String(process.env.OPENAI_API_KEY || "").trim();
    if (!apiKey) {
        return { ok: false, skipped: true, code: "REALTIME_NOT_CONFIGURED" };
    }
    try {
        const res = await fetch(`${HANGUP_URL}/${encodeURIComponent(callId)}/hangup`, {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}`, Accept: "*/*" },
        });
        if (res.ok || res.status === 404 || res.status === 410) {
            return { ok: true, callId, status: res.status };
        }
        return { ok: false, callId, status: res.status };
    } catch (err) {
        return { ok: false, callId, error: err?.message || "hangup_failed" };
    }
}

/**
 * @param {object} call
 */
export async function teardownSarahCallProviderSession(call) {
    if (call?.providerHangupAt) {
        return { duplicate: true, ok: true };
    }
    const result = await hangupOpenAiRealtimeCall(call?.providerSessionRef);
    if (result.ok || result.skipped) {
        call.providerHangupAt = new Date().toISOString();
        call.providerHangupStatus = result.ok ? "hung_up" : result.code || "skipped";
    } else {
        call.providerHangupStatus = `failed_${result.status || "unknown"}`;
    }
    return result;
}