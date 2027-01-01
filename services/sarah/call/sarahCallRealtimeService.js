/**
 * SC-03 — OpenAI Realtime WebRTC negotiation (unified interface).
 */
import { randomUUID } from "node:crypto";
import { bootstrapEnv } from "../../env/startupEnv.js";
import { getSarahCallConfig } from "./sarahCallConfig.js";
import { safetyIdentifierForUid } from "./sarahCallStore.js";
import { normalizeSdpForWebRtc, answerSdpHasSlashInIcePwd } from "./sarahCallSdp.js";
import { getRealtimeModelCandidates } from "../../ai/hybridModelCatalog.js";
import { buildSarahCallRealtimeToolDefinitions } from "./sarahCallRealtimeToolSchemas.js";

bootstrapEnv();

const REALTIME_CALLS_URL = "https://api.openai.com/v1/realtime/calls";

const REALTIME_VOICES = new Set([
    "alloy",
    "ash",
    "ballad",
    "coral",
    "echo",
    "sage",
    "shimmer",
    "verse",
    "marin",
    "cedar",
]);

/** Map legacy TTS names to Realtime voices when needed. */
function normalizeRealtimeVoice(voice) {
    const v = String(voice || "marin")
        .trim()
        .toLowerCase();
    if (REALTIME_VOICES.has(v)) return v;
    if (v === "shimmer" || v === "nova") return "marin";
    return "marin";
}

/**
 * Match OpenAI / requests multipart: name="sdp" and name="session" without filenames.
 * @param {string} sdp
 * @param {string} sessionJson
 */
function buildRealtimeMultipartBody(sdp, sessionJson) {
    const boundary = `----formdata-ziric-${randomUUID()}`;
    const chunks = [
        Buffer.from(`--${boundary}\r\n`, "utf8"),
        Buffer.from('Content-Disposition: form-data; name="sdp"\r\n', "utf8"),
        Buffer.from("Content-Type: application/sdp\r\n\r\n", "utf8"),
        Buffer.from(sdp.endsWith("\n") ? sdp : `${sdp}\n`, "utf8"),
        Buffer.from("\r\n", "utf8"),
        Buffer.from(`--${boundary}\r\n`, "utf8"),
        Buffer.from('Content-Disposition: form-data; name="session"\r\n', "utf8"),
        Buffer.from("Content-Type: application/json\r\n\r\n", "utf8"),
        Buffer.from(sessionJson, "utf8"),
        Buffer.from("\r\n", "utf8"),
        Buffer.from(`--${boundary}--\r\n`, "utf8"),
    ];
    return {
        body: Buffer.concat(chunks),
        contentType: `multipart/form-data; boundary=${boundary}`,
    };
}

/**
 * @param {string} offerSdp
 * @param {string} sessionConfig
 * @param {string} apiKey
 * @param {string} safetyId
 */
async function postRealtimeCall(offerSdp, sessionConfig, apiKey, safetyId) {
    const headers = {
        Authorization: `Bearer ${apiKey}`,
        "OpenAI-Safety-Identifier": safetyId,
        Accept: "application/sdp",
    };

  // Prefer undici FormData (no manual Content-Type — boundary must be set by fetch).
    try {
        const fd = new FormData();
        fd.append("sdp", new Blob([offerSdp], { type: "application/sdp" }));
        fd.append("session", sessionConfig);
        const res = await fetch(REALTIME_CALLS_URL, { method: "POST", headers, body: fd });
        const text = await res.text();
        if (res.ok && text.includes("v=0")) {
            return { ok: true, text, status: res.status, headers: res.headers };
        }
        if (/field 'sdp' is required|multipart form/i.test(text)) {
            /* fall through to manual multipart */
        } else {
            return { ok: res.ok, text, status: res.status, headers: res.headers };
        }
    } catch {
        /* manual multipart */
    }

    const multipart = buildRealtimeMultipartBody(offerSdp, sessionConfig);
    const res = await fetch(REALTIME_CALLS_URL, {
        method: "POST",
        headers: { ...headers, "Content-Type": multipart.contentType },
        body: multipart.body,
    });
    const text = await res.text();
    return { ok: res.ok, text, status: res.status, headers: res.headers };
}

/**
 * @param {{ uid: string, offerSdp: string, instructions: string, scope?: string }} input
 * @returns {Promise<{ answerSdp: string, sessionRef?: string|null, model?: string|null }>}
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
    const modelCandidates = getRealtimeModelCandidates();
    const callScope = input.scope === "company" ? "company" : "personal";
    const providerTools =
        cfg.realtimeProviderTools && buildSarahCallRealtimeToolDefinitions(callScope);

    const offerSdp = String(input.offerSdp || "").trim();
    if (!offerSdp.includes("v=0")) {
        throw Object.assign(new Error("Invalid WebRTC offer (empty SDP)"), {
            status: 400,
            code: "SDP_INVALID",
        });
    }

    let lastError = null;
    for (const model of modelCandidates) {
        const sessionBody = {
            type: "realtime",
            model,
            instructions: String(input.instructions || "").slice(0, 12000),
            output_modalities: ["audio"],
            audio: {
                input: {
                    turn_detection: {
                        type: "server_vad",
                        threshold: 0.55,
                        prefix_padding_ms: 280,
                        silence_duration_ms: 650,
                        create_response: true,
                        interrupt_response: true,
                    },
                },
                output: { voice: normalizeRealtimeVoice(cfg.voice) },
            },
        };
        if (providerTools?.length) {
            sessionBody.tools = providerTools;
            sessionBody.tool_choice = "auto";
        }
        const sessionConfig = JSON.stringify(sessionBody);
        const posted = await postRealtimeCall(
            offerSdp,
            sessionConfig,
            apiKey,
            safetyIdentifierForUid(input.uid)
        );
        const answerSdp = posted.text;
        if (posted.ok && answerSdp.trim().includes("v=0")) {
            let normalized = normalizeSdpForWebRtc(answerSdp);
            const safetyId = safetyIdentifierForUid(input.uid);
            if (input.avoidSlashIcePwd && answerSdpHasSlashInIcePwd(normalized)) {
                for (let iceTry = 0; iceTry < 5 && answerSdpHasSlashInIcePwd(normalized); iceTry += 1) {
                    const retry = await postRealtimeCall(offerSdp, sessionConfig, apiKey, safetyId);
                    if (!retry.ok || !String(retry.text || "").includes("v=0")) break;
                    normalized = normalizeSdpForWebRtc(retry.text);
                }
            }
            return {
                answerSdp: normalized,
                sessionRef:
                    posted.headers?.get("Location") || posted.headers?.get("OpenAI-Session-Id") || null,
                model,
            };
        }

        let message = answerSdp.slice(0, 400) || `Realtime HTTP ${posted.status}`;
        if (message.trim().startsWith("{")) {
            try {
                const parsed = JSON.parse(answerSdp);
                message = parsed?.error?.message || message;
            } catch {
                /* keep raw */
            }
        }
        lastError = message;
        const isModelError = /model|does not exist|not found|invalid.*model/i.test(message);
        const hasNext = modelCandidates.indexOf(model) < modelCandidates.length - 1;
        console.error("[sarah-call] realtime negotiate failed", {
            model,
            status: posted.status,
            sdpBytes: offerSdp.length,
            message: message.slice(0, 160),
            willRetry: isModelError && hasNext,
        });
        if (!isModelError || !hasNext) break;
    }

    throw Object.assign(new Error(lastError || "Realtime negotiation failed"), {
        status: 502,
        code: "SARAH_CALL_REALTIME_FAILED",
    });
}