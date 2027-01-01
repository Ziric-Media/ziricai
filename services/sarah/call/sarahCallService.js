/**
 * SC-03 — Sarah Call session orchestration.
 */
import { assertConsumerAuthorizedForCompanySarahCall } from "./sarahCallCompanyAccess.js";
import { getOrCreatePersonalSarahSession } from "../personal/personalSarahSessionStore.js";
import { openUserConversation } from "../../users/userConversationService.js";
import { getSarahCallConfig } from "./sarahCallConfig.js";
import {
    createCallRecord,
    loadCall,
    saveCall,
    listCallsForUser,
    publicCallDetail,
    findActiveCallForUser,
    isCallSessionStale,
    getRememberedTranscriptConsent,
} from "./sarahCallStore.js";
import { buildPersonalCallInstructions, buildCompanyCallInstructions } from "./sarahCallInstructions.js";
import { negotiateRealtimeCall } from "./sarahCallRealtimeService.js";
import { normalizeSdpForWebRtc, sanitizeAndroidWebRtcAnswer } from "./sarahCallSdp.js";
import { getConsumerEntitlements } from "../../revenue/entitlementEngine.js";
import { auditLog } from "../../audit/auditLog.js";
import { finalizeSarahCallUsage, parseSarahCallProviderUsageFromBody } from "./sarahCallUsage.js";
import { teardownSarahCallProviderSession } from "./sarahCallRealtimeTeardown.js";

function assertCallEnabled() {
    const cfg = getSarahCallConfig();
    if (!cfg.enabled) {
        throw Object.assign(new Error("Sarah Call is disabled"), { status: 503, code: "SARAH_CALL_DISABLED" });
    }
    return cfg;
}

/**
 * @param {string} uid
 * @param {object} profile
 * @param {object} body
 */
export async function startSarahCall(uid, profile, body = {}) {
    const cfg = assertCallEnabled();
    let active = await findActiveCallForUser(uid, { includeStale: true });
    if (active && (body.replaceActive || isCallSessionStale(active))) {
        await endSarahCall(uid, active.callId, {
            failureCode: body.replaceActive ? "REPLACED" : "STALE_SESSION",
        });
        active = null;
    }
    if (active) {
        throw Object.assign(new Error("You already have an active call"), {
            status: 409,
            code: "SARAH_CALL_ACTIVE",
            callId: active.callId,
        });
    }

    const scope = body.scope === "company" ? "company" : "personal";
    const offerSdp = String(body.sdp || body.offerSdp || "").trim();
    if (!offerSdp) {
        throw Object.assign(new Error("WebRTC offer SDP required"), { status: 400, code: "SDP_REQUIRED" });
    }

    let transcriptConsent = body.transcriptConsent === "granted" ? "granted" : "declined";
    if (body.transcriptConsent == null && getRememberedTranscriptConsent(uid)) {
        transcriptConsent = getRememberedTranscriptConsent(uid);
    }

    let companyId = null;
    let companyName = null;
    let conversationId = null;
    let relatedSessionId = null;

    if (scope === "company") {
        companyId = String(body.companyId || "").trim();
        if (!companyId) {
            throw Object.assign(new Error("companyId required for company calls"), {
                status: 400,
                code: "COMPANY_ID_REQUIRED",
            });
        }
        const authz = await assertConsumerAuthorizedForCompanySarahCall(uid, companyId, {
            conversationId: body.conversationId || null,
        });
        companyName = authz.entry?.displayName || authz.entry?.name || body.companyName || null;
        let conv = authz.conversation;
        if (!conv) {
            conv = await openUserConversation(uid, companyId, {
                consumerDisplayName: profile.preferredName || profile.firstName || profile.displayName || "Guest",
            });
        }
        conversationId = conv.id;
    } else {
        const session = await getOrCreatePersonalSarahSession({
            userId: uid,
            sessionId: body.relatedSessionId || null,
            createIfMissing: true,
        });
        relatedSessionId = session?.id || null;
    }

    const entitlementsPromise = getConsumerEntitlements(uid).catch(() => null);
    const instructionsPromise =
        scope === "company"
            ? buildCompanyCallInstructions({ uid, companyId, companyName, profile })
            : entitlementsPromise.then((entitlements) =>
                  buildPersonalCallInstructions({ uid, profile, entitlements })
              );

    const [call, instructions] = await Promise.all([
        createCallRecord({
            uid,
            scope,
            companyId,
            companyName,
            conversationId,
            relatedSessionId,
            transcriptConsent,
            consentRemember: Boolean(body.rememberConsent || body.consentRemember),
        }),
        instructionsPromise,
    ]);

    let answerSdp = null;
    let providerSessionRef = null;
    try {
        const clientPlatform = String(body.clientPlatform || body.clientHint || "").toLowerCase();
        const avoidSlashIcePwd =
            body.avoidSlashIcePwd === true || clientPlatform === "android";
        const negotiated = await negotiateRealtimeCall({
            uid,
            offerSdp,
            instructions,
            scope,
            avoidSlashIcePwd,
        });
        answerSdp = negotiated.answerSdp;
        providerSessionRef = negotiated.sessionRef;
        call.realtimeModel = negotiated.model || cfg.model;
        call.status = "active";
        call.connectedAt = new Date().toISOString();
        call.providerSessionRef = providerSessionRef;
    } catch (err) {
        call.status = "failed";
        call.failureCode = err.code || "REALTIME_FAILED";
        call.endedAt = new Date().toISOString();
        await saveCall(call);
        await finalizeSarahCallUsage(call, { providerUsage: null }).catch(() => null);
        await saveCall(call);
        throw err;
    }

    await saveCall(call);
    auditLog("sarah_call.started", { uid, callId: call.callId, scope, companyId });

    const normalizedAnswer = sanitizeAndroidWebRtcAnswer(answerSdp);
    const answerSdpB64 = Buffer.from(normalizedAnswer, "utf8").toString("base64");

    return {
        callId: call.callId,
        answerSdp: normalizedAnswer,
        answerSdpB64,
        sessionRef: providerSessionRef,
        scope,
        companyId,
        companyName,
        conversationId,
        relatedSessionId,
        maxDurationSec: cfg.maxDurationSec,
        warnAtPercent: cfg.warnAtPercent,
        status: call.status,
    };
}

export async function heartbeatSarahCall(uid, callId) {
    const call = await loadCall(uid, callId);
    if (!call || call.uid !== uid) {
        throw Object.assign(new Error("Call not found"), { status: 404, code: "CALL_NOT_FOUND" });
    }
    if (!["active", "reconnecting", "connecting"].includes(call.status)) {
        return { call: publicCallDetail(call), active: false };
    }
    const cfg = getSarahCallConfig();
    const started = Date.parse(call.connectedAt || call.startedAt);
    const durationSec = Math.max(0, Math.floor((Date.now() - started) / 1000));
    call.durationSec = durationSec;
    if (durationSec >= cfg.maxDurationSec) {
        call.status = "completed";
        call.endedAt = new Date().toISOString();
        call.failureCode = "DURATION_LIMIT";
        await teardownSarahCallProviderSession(call).catch(() => null);
        await finalizeSarahCallUsage(call, { providerUsage: null }).catch(() => null);
        await saveCall(call);
        return { call: publicCallDetail(call), active: false, endReason: "DURATION_LIMIT" };
    }
    await saveCall(call);
    return {
        call: publicCallDetail(call),
        active: true,
        durationSec,
        warn: durationSec >= Math.floor((cfg.maxDurationSec * cfg.warnAtPercent) / 100),
    };
}

export async function endSarahCall(uid, callId, body = {}) {
    const call = await loadCall(uid, callId);
    if (!call || call.uid !== uid) {
        throw Object.assign(new Error("Call not found"), { status: 404, code: "CALL_NOT_FOUND" });
    }
    const ended = new Date().toISOString();
    if (call.connectedAt) {
        call.durationSec = Math.max(
            call.durationSec,
            Math.floor((Date.parse(ended) - Date.parse(call.connectedAt)) / 1000)
        );
    }
    call.endedAt = ended;
    call.status = body.failureCode ? "failed" : call.status === "active" ? "completed" : call.status;
    call.failureCode = body.failureCode || call.failureCode || null;

    if (call.transcriptConsent === "granted" && Array.isArray(body.transcriptSegments) && body.transcriptSegments.length) {
        call.transcriptSegments = body.transcriptSegments
            .slice(0, 500)
            .map((s) => ({
                ts: s.ts || s.at || null,
                role: s.role === "assistant" ? "assistant" : "user",
                text: String(s.text || "").slice(0, 4000),
            }))
            .filter((s) => s.text);
        call.transcriptStatus = call.transcriptSegments.length ? "ready" : "pending";
    } else if (call.transcriptConsent !== "granted") {
        call.transcriptStatus = "withheld";
        call.transcriptSegments = [];
    }

    await teardownSarahCallProviderSession(call).catch(() => null);

    const { providerUsage, rejected: usageRejected } = parseSarahCallProviderUsageFromBody(body);
    const safeProviderUsage = usageRejected ? null : providerUsage;
    const usageResult = await finalizeSarahCallUsage(call, { providerUsage: safeProviderUsage }).catch(() => null);

    await saveCall(call);
    auditLog("sarah_call.ended", {
        uid,
        callId,
        durationSec: call.durationSec,
        status: call.status,
        usageTurnId: usageResult?.usageTurnId || call.usageTurnId || null,
        usageDuplicate: Boolean(usageResult?.duplicate),
    });

    return publicCallDetail(call);
}

export async function getSarahCallHistory(uid) {
    return listCallsForUser(uid);
}

export async function getSarahCallDetail(uid, callId) {
    const call = await loadCall(uid, callId);
    if (!call || call.uid !== uid) {
        throw Object.assign(new Error("Call not found"), { status: 404, code: "CALL_NOT_FOUND" });
    }
    return publicCallDetail(call);
}

export function getSarahCallPublicConfig() {
    const cfg = getSarahCallConfig();
    return {
        enabled: cfg.enabled,
        realtimeAvailable: cfg.realtimeAvailable,
        maxDurationSec: cfg.maxDurationSec,
        warnAtPercent: cfg.warnAtPercent,
        realtimeProviderTools: cfg.realtimeProviderTools,
    };
}