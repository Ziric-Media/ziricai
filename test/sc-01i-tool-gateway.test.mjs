/**
 * SC-01I — Sarah Call tool gateway (deny by default).
 */
import assert from "node:assert/strict";
import {
    createCallRecord,
    loadCall,
    saveCall,
    clearSarahCallsForTests,
} from "../services/sarah/call/sarahCallStore.js";
import { invokeSarahCallTool } from "../services/sarah/call/sarahCallToolGateway.js";

process.env.STORAGE_BACKEND = "memory";

const UID = "sc01i-tools";

async function run() {
    clearSarahCallsForTests();
    const row = await createCallRecord({ uid: UID, scope: "personal", transcriptConsent: "declined" });
    let call = await loadCall(UID, row.callId);
    call = { ...call, status: "active", connectedAt: new Date().toISOString() };
    await saveCall(call);

    await assert.rejects(
        () =>
            invokeSarahCallTool(UID, row.callId, { toolName: "createPersonalReminder" }, { firstName: "T" }),
        (e) => e.code === "SARAH_CALL_TOOL_FORBIDDEN"
    );

    await assert.rejects(
        () =>
            invokeSarahCallTool("other-user", row.callId, { toolName: "searchMyKnowledge" }, { firstName: "X" }),
        (e) => e.code === "CALL_NOT_FOUND"
    );

    console.log("sc-01i-tool-gateway.test.mjs OK");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});