/**
 * SC-01J / SC-01K — Route Sarah Call tools through Personal / Company reception orchestration.
 */
import { SARAH_PERSONA } from "../sarahPersona.js";
import { executeTool } from "../toolRegistry.js";
import { initSarahTools } from "../tools/index.js";
import { buildPersonalSarahContext } from "../personal/personalSarahContext.js";
import { executePersonalSarahTool } from "../personal/personalSarahTools.js";
import { buildCompanyReceptionContext } from "../network/companyReceptionContext.js";
import { assertConsumerAuthorizedForCompanySarahCall } from "./sarahCallCompanyAccess.js";
import { isSarahCallToolAllowedForScope } from "./sarahCallToolPolicy.js";
import {
    claimSarahCallToolIdempotency,
    finalizeSarahCallToolIdempotency,
    getSarahCallToolIdempotentResult,
} from "./sarahCallToolIdempotency.js";
import { HYBRID_MODULE } from "../../ai/hybridModelRouter.js";
import { auditLog } from "../../audit/auditLog.js";

function sanitizeToolArgs(scope, call, args = {}) {
    const raw = args && typeof args === "object" && !Array.isArray(args) ? { ...args } : {};
    if (scope === "company") {
        if (raw.companyId && String(raw.companyId) !== String(call.companyId)) {
            throw Object.assign(new Error("companyId does not match this call"), {
                status: 403,
                code: "COMPANY_CALL_FORBIDDEN",
            });
        }
        raw.companyId = call.companyId;
    }
    return raw;
}

function appendToolLog(call, entry) {
    if (!Array.isArray(call.toolExecutionLog)) call.toolExecutionLog = [];
    call.toolExecutionLog.push(entry);
    if (call.toolExecutionLog.length > 40) call.toolExecutionLog.shift();
}

/**
 * Company Sarah tool context — same reception vertical signals as Sarah Network dispatch (not generic PUBLIC_RECEPTION).
 * @param {object} call
 * @param {object} profile
 */
export async function buildCompanySarahCallToolContext(call, profile) {
    await assertConsumerAuthorizedForCompanySarahCall(call.uid, call.companyId, {
        conversationId: call.conversationId,
    });
    const receptionCtx = await buildCompanyReceptionContext(call.companyId, call.uid, {
        consumerDisplayName:
            profile.preferredName || profile.firstName || profile.displayName || "Guest",
        sessionId: call.relatedSessionId || null,
    });
    return {
        ...receptionCtx,
        persona: SARAH_PERSONA.COMPANY_RECEPTION,
        surface: "sarah_app_call",
        channel: "sarah_app",
        conversationId: call.conversationId,
    };
}

/**
 * @param {object} call — active call row
 * @param {object} profile — consumer profile
 * @param {{ toolName: string, arguments?: object, idempotencyKey?: string }} input
 */
export async function executeSarahCallToolOrchestrated(call, profile, input) {
    const toolName = String(input.toolName || "").trim();
    const idempotencyKey = String(input.idempotencyKey || input.requestId || input.callId || "").trim();
    const scope = call.scope === "company" ? "company" : "personal";

    if (!isSarahCallToolAllowedForScope(toolName, scope)) {
        throw Object.assign(new Error("This action is not available during a voice call"), {
            status: 403,
            code: "SARAH_CALL_TOOL_FORBIDDEN",
        });
    }

    if (idempotencyKey) {
        const l1 = getSarahCallToolIdempotentResult(call.callId, idempotencyKey);
        if (l1) return { ...l1, duplicate: true };
    }

    const claim = idempotencyKey
        ? await claimSarahCallToolIdempotency(call.uid, call.callId, idempotencyKey)
        : { claimed: true };
    if (claim.duplicate && claim.result) return { ...claim.result, duplicate: true };
    if (claim.inFlight) {
        throw Object.assign(new Error("Tool execution already in progress"), {
            status: 409,
            code: "SARAH_CALL_TOOL_IN_FLIGHT",
        });
    }
    if (claim.stalePending) {
        throw Object.assign(new Error("Prior tool claim did not complete; use a new request id"), {
            status: 409,
            code: claim.code || "SARAH_CALL_TOOL_STALE_PENDING",
        });
    }

    const args = sanitizeToolArgs(scope, call, input.arguments || input.args || {});

    let result;
    if (scope === "company") {
        initSarahTools();
        const ctx = await buildCompanySarahCallToolContext(call, profile);
        result = await executeTool(toolName, ctx, args);
    } else {
        const personalCtx = await buildPersonalSarahContext({
            uid: call.uid,
            consumerProfile: profile || {},
        });
        personalCtx.surface = "sarah_call";
        personalCtx.sessionId = call.relatedSessionId || null;
        result = await executePersonalSarahTool(toolName, personalCtx, args, {
            sessionId: call.relatedSessionId,
        });
    }

    if (!result || result.success === false) {
        auditLog("sarah_call.tool_failed", {
            uid: call.uid,
            callId: call.callId,
            toolName,
            scope,
            companyId: call.companyId || null,
            code: result?.code || result?.error || "TOOL_FAILED",
        });
        const failed = {
            success: false,
            tool: toolName,
            scope,
            error: result?.error || "Tool execution failed",
            code: result?.code || "SARAH_CALL_TOOL_FAILED",
            capabilityModule: HYBRID_MODULE.SARAH_CALL,
        };
        if (idempotencyKey) {
            await finalizeSarahCallToolIdempotency(call.uid, call.callId, idempotencyKey, failed);
        }
        appendToolLog(call, {
            toolName,
            idempotencyKey: idempotencyKey || null,
            success: false,
            at: new Date().toISOString(),
        });
        return failed;
    }

    const ok = {
        success: true,
        tool: toolName,
        scope,
        message: result.message || null,
        data: result.data || null,
        capabilityModule: HYBRID_MODULE.SARAH_CALL,
        duplicate: false,
    };

    auditLog("sarah_call.tool_ok", {
        uid: call.uid,
        callId: call.callId,
        toolName,
        scope,
        companyId: call.companyId || null,
    });
    if (idempotencyKey) {
        await finalizeSarahCallToolIdempotency(call.uid, call.callId, idempotencyKey, ok);
    }
    appendToolLog(call, {
        toolName,
        idempotencyKey: idempotencyKey || null,
        success: true,
        at: new Date().toISOString(),
    });

    return ok;
}