/**
 * SC-03 — OpenAI Realtime WebRTC negotiation (unified interface).
 */
import { bootstrapEnv } from "../../env/startupEnv.js";
import { getSarahCallConfig } from "./sarahCallConfig.js";
import { safetyIdentifierForUid } from "./sarahCallStore.js";

bootstrapEnv();

const REALTIME_CALLS_URL = "https://api.openai.com/v1/realtime/calls";

/**
 * @param {{ uid: string, offerSdp: string, instructions: string }} input
 * @returns {Promise<{ answerSdp: string, sessionRef?: string|null }>}
 */
export async function negotiateRealtimeCall(input) {
    const apiKey = String(process.env.OPENAI_API_KEY || "").trim();
    if (!apiKey) {
        throw Object.assign(new Error("Realtime voice is not configured on this server"), {
            status: 503,
            code: "SARAH_CALL_REALTIME_UNAVAILABLE",
        });
    }
    const cfg = getSarahCallConfig();
    const sessionConfig = JSON.stringify({
        type: "realtime",
        model: cfg.model,
        instructions: String(input.instructions || "").slice(0, 12000),
        audio: {
            input: { transcription: { model: "whisper-1" } },
            output: { voice: cfg.voice },
        },
    });

    const fd = new FormData();
    fd.set("sdp", input.offerSdp);
    fd.set("session", sessionConfig);

    const res = await fetch(REALTIME_CALLS_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "OpenAI-Safety-Identifier": safetyIdentifierForUid(input.uid),
        },
        body: fd,
    });

    const answerSdp = await res.text();
    if (!res.ok) {
        throw Object.assign(new Error(answerSdp.slice(0, 400) || `Realtime HTTP ${res.status}`), {
            status: 502,
            code: "SARAH_CALL_REALTIME_FAILED",
        });
    }

    return {
        answerSdp,
        sessionRef: res.headers.get("Location") || res.headers.get("OpenAI-Session-Id") || null,
    };
}