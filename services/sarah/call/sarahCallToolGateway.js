/**
 * SC-01J — Sarah Call tool execution gateway (server-mediated orchestrator only).
 */
import { loadCall, saveCall } from "./sarahCallStore.js";
import { isSarahCallToolAllowedForScope } from "./sarahCallToolPolicy.js";
import { executeSarahCallToolOrchestrated } from "./sarahCallToolOrchestrator.js";
import { auditLog } from "../../audit/auditLog.js";

export {
    SARAH_CALL_PERSONAL_TOOLS,
    SARAH_CALL_COMPANY_TOOLS,
    isSarahCallToolAllowedForScope,
} from "./sarahCallToolPolicy.js";

/** @deprecated */
export const SARAH_CALL_REALTIME_TOOL_ALLOWLIST = [];

/**
 * @param {string} toolName
 * @param {string} scope
 */
export function isSarahCallToolAllowed(toolName, scope = "personal") {
    return isSarahCallToolAllowedForScope(toolName, scope);
}

/**
 * @param {string} uid
 * @param {string} callId
 * @param {{ toolName: string, arguments?: object, idempotencyKey?: string, requestId?: string }} body
 * @param {object} [profile]
 */
export async function invokeSarahCallTool(uid, callId, body = {}, profile = {}) {
    const toolName = String(body.toolName || "").trim();
    if (!toolName) {
        throw Object.assign(new Error("toolName required"), { status: 400, code: "TOOL_NAME_REQUIRED" });
    }

    const call = await loadCall(uid, callId);
    if (!call || call.uid !== uid) {
        throw Object.assign(new Error("Call not found"), { status: 404, code: "CALL_NOT_FOUND" });
    }
    if (!["active", "connecting", "reconnecting"].includes(call.status)) {
        throw Object.assign(new Error("Call is not active"), { status: 409, code: "CALL_NOT_ACTIVE" });
    }

    const scope = call.scope === "company" ? "company" : "personal";
    if (!isSarahCallToolAllowedForScope(toolName, scope)) {
        auditLog("sarah_call.tool_denied", {
            uid,
            callId,
            toolName,
            scope,
            companyId: call.companyId || null,
        });
        throw Object.assign(new Error("This action is not available during a voice call"), {
            status: 403,
            code: "SARAH_CALL_TOOL_FORBIDDEN",
        });
    }

    const result = await executeSarahCallToolOrchestrated(call, profile, body);
    await saveCall(call);
    return { result };
}