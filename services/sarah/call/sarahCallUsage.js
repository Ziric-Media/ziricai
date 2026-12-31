/**
 * SC-01G — Sarah Call HYBRID usage finalisation (consumer uid scope; companyId on record).
 */
import { HYBRID_MODULE } from "../../ai/hybridModelRouter.js";
import { estimateRealtimeCostUsd } from "../../ai/hybridModelCatalog.js";
import { getSarahCallConfig } from "./sarahCallConfig.js";
import {
    PersonalSarahTurnUsageCollector,
} from "../personal/personalSarahTurnUsage.js";
import { persistPersonalSarahTurnUsage } from "../personal/personalSarahTurnUsageStore.js";
import {
    realtimeUsageToPayload,
    validateSarahCallRealtimeUsageFromBody,
} from "./sarahCallRealtimeUsageCollector.js";

/**
 * @param {string} callId
 */
export function sarahCallUsageTurnId(callId) {
    const id = String(callId || "")
        .trim()
        .replace(/^call_/, "");
    return `pturn_call_${id}`;
}

/**
 * Optional provider usage from client end payload (OpenAI Realtime session metrics).
 * @param {object} [body]
 */
function providerUsageFromPayload(payload) {
    if (!payload) return null;
    const inputTokens = Number(payload.input_tokens) || 0;
    const outputTokens = Number(payload.output_tokens) || 0;
    const inputDetails = payload.input_token_details || {};
    const outputDetails = payload.output_token_details || {};
    const inputAudioTokens =
        inputDetails.audio_tokens != null ? Number(inputDetails.audio_tokens) : null;
    const outputAudioTokens =
        outputDetails.audio_tokens != null ? Number(outputDetails.audio_tokens) : null;
    const hasAudio =
        (Number.isFinite(inputAudioTokens) && inputAudioTokens > 0) ||
        (Number.isFinite(outputAudioTokens) && outputAudioTokens > 0);
    if (inputTokens <= 0 && outputTokens <= 0 && !hasAudio) return null;
    return {
        inputTokens,
        outputTokens,
        inputAudioTokens: Number.isFinite(inputAudioTokens) ? inputAudioTokens : null,
        outputAudioTokens: Number.isFinite(outputAudioTokens) ? outputAudioTokens : null,
    };
}

function hasProviderUsageMetrics(providerUsage) {
    if (!providerUsage) return false;
    if (providerUsage.inputTokens > 0 || providerUsage.outputTokens > 0) return true;
    return (
        (providerUsage.inputAudioTokens ?? 0) > 0 || (providerUsage.outputAudioTokens ?? 0) > 0
    );
}

/**
 * @param {object} [body]
 * @returns {{ providerUsage: object|null, rejected: boolean }}
 */
export function parseSarahCallProviderUsageFromBody(body = {}) {
    const validated = validateSarahCallRealtimeUsageFromBody(body);
    const providerUsage = providerUsageFromPayload(validated.payload);
    return { providerUsage, rejected: validated.rejected };
}

/** @param {object} [body] */
export function parseSarahCallProviderUsage(body = {}) {
    return parseSarahCallProviderUsageFromBody(body).providerUsage;
}

export { realtimeUsageToPayload };

function usageOutcomeForCall(call) {
    if (call.failureCode && call.status !== "completed") return "failed";
    if (call.status === "failed") return "failed";
    return "success";
}

function buildUsageSummary(call, fin, providerUsage) {
    const reported = hasProviderUsageMetrics(providerUsage);
    return {
        capabilityModule: HYBRID_MODULE.SARAH_CALL,
        usageTurnId: fin.turnId,
        model: fin.model || null,
        durationSec: Number(call.durationSec) || 0,
        scope: call.scope || "personal",
        companyId: call.companyId || null,
        estimatedProviderCostUsd: fin.estimatedProviderCostUsd ?? null,
        inputTokens: fin.inputTokens || 0,
        outputTokens: fin.outputTokens || 0,
        inputAudioTokens: providerUsage?.inputAudioTokens ?? null,
        outputAudioTokens: providerUsage?.outputAudioTokens ?? null,
        usageFinalisationStatus: reported ? "provider_reported" : "duration_only",
        meteringSource: fin.meteringSource || null,
    };
}

/**
 * Persist one usage turn per call (idempotent). Does not deduct credits in SC-01.
 * @param {object} call — mutable call row from sarahCallStore
 * @param {{ providerUsage?: ReturnType<typeof parseSarahCallProviderUsage> }} [opts]
 */
export async function finalizeSarahCallUsage(call, opts = {}) {
    if (call.usageFinalizedAt) {
        return {
            ok: true,
            duplicate: true,
            usageTurnId: call.usageTurnId || sarahCallUsageTurnId(call.callId),
        };
    }

    const turnId = sarahCallUsageTurnId(call.callId);
    const model = String(call.realtimeModel || getSarahCallConfig().model || "").trim() || null;
    const providerUsage = opts.providerUsage || null;

    const collector = new PersonalSarahTurnUsageCollector({
        turnId,
        uid: call.uid,
        sessionId: call.relatedSessionId || call.conversationId || call.callId,
        surface: "sarah_call",
    });
    collector.capabilityModule = HYBRID_MODULE.SARAH_CALL;
    collector.modelRouting = "openai_realtime_webrtc";
    if (model) collector.model = model;

    const reported = hasProviderUsageMetrics(providerUsage);
    if (reported && (providerUsage.inputTokens > 0 || providerUsage.outputTokens > 0)) {
        collector.recordModelCall({
            model: model || "openai_realtime",
            usage: {
                prompt_tokens: providerUsage.inputTokens,
                completion_tokens: providerUsage.outputTokens,
            },
            capabilityModule: HYBRID_MODULE.SARAH_CALL,
        });
    }

    const fin = collector.finalize({
        outcome: usageOutcomeForCall(call),
        errorCode: call.failureCode || null,
        creditsCalculated: null,
        creditsDeducted: null,
        providerCostZar: null,
    });

    if (reported && (providerUsage.inputTokens > 0 || providerUsage.outputTokens > 0) && model) {
        fin.estimatedProviderCostUsd = estimateRealtimeCostUsd({
            modelId: model,
            inputTokens: providerUsage.inputTokens,
            outputTokens: providerUsage.outputTokens,
        });
    } else {
        fin.estimatedProviderCostUsd = null;
    }
    fin.creditsCalculated = null;
    fin.creditsDeducted = null;
    fin.estimatedProviderCostZar = null;
    fin.meteringSource = reported ? "openai_realtime_reported" : "sarah_call_duration_only";
    fin.sarahCall = {
        callId: call.callId,
        scope: call.scope || "personal",
        companyId: call.companyId || null,
        provider: "openai",
        providerSessionRef: call.providerSessionRef || null,
        durationSec: Number(call.durationSec) || 0,
        inputAudioTokens: providerUsage?.inputAudioTokens ?? null,
        outputAudioTokens: providerUsage?.outputAudioTokens ?? null,
        usageFinalisationStatus: reported ? "provider_reported" : "duration_only",
    };

    const persisted = await persistPersonalSarahTurnUsage(fin);
    const now = new Date().toISOString();
    call.usageTurnId = turnId;
    call.usageFinalizedAt = now;
    call.usageSummary = buildUsageSummary(call, fin, providerUsage);

    return {
        ok: persisted.ok,
        duplicate: persisted.duplicate,
        usageTurnId: turnId,
        usageSummary: call.usageSummary,
    };
}