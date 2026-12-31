/**
 * SC-01K — Durable tool idempotency on call row (memory backend).
 */
import assert from "node:assert/strict";
import {
    clearSarahCallsForTests,
    createCallRecord,
    loadCall,
    saveCall,
} from "../services/sarah/call/sarahCallStore.js";
import { invokeSarahCallTool } from "../services/sarah/call/sarahCallToolGateway.js";
import { clearSarahCallToolIdempotencyForTests } from "../services/sarah/call/sarahCallToolIdempotency.js";

process.env.STORAGE_BACKEND = "memory";
process.env.SARAH_CALL_ENABLED = "true";

const UID = "sc01k-idem";
const PROFILE = { firstName: "Sam" };

async function run() {
    clearSarahCallsForTests();
    clearSarahCallToolIdempotencyForTests();

    const row = await createCallRecord({ uid: UID, scope: "personal", transcriptConsent: "declined" });
    let call = await loadCall(UID, row.callId);
    call = { ...call, status: "active", connectedAt: new Date().toISOString() };
    await saveCall(call);

    const first = await invokeSarahCallTool(
        UID,
        row.callId,
        { toolName: "listKnowledgeSections", idempotencyKey: "idem-a" },
        PROFILE
    );
    assert.equal(first.result.success, true);
    assert.equal(first.result.duplicate, false);

    const second = await invokeSarahCallTool(
        UID,
        row.callId,
        { toolName: "listKnowledgeSections", idempotencyKey: "idem-a" },
        PROFILE
    );
    assert.equal(second.result.duplicate, true);

    call = await loadCall(UID, row.callId);
    assert.ok(call.toolIdempotencyCache?.["idem-a"]?.result?.success);

    console.log("sc-01k-tool-idempotency.test.mjs OK");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});