/**
 * SC-01K-B — Idempotency behaviour on memory persistence (explicitly NOT multi-replica durable).
 */
import assert from "node:assert/strict";
import {
    clearSarahCallsForTests,
    createCallRecord,
    loadCall,
    saveCall,
} from "../services/sarah/call/sarahCallStore.js";
import {
    claimSarahCallToolIdempotency,
    clearSarahCallToolIdempotencyForTests,
    finalizeSarahCallToolIdempotency,
    getSarahCallToolIdempotencyPersistenceLabel,
    setPendingStaleMsForTests,
} from "../services/sarah/call/sarahCallToolIdempotency.js";
import { invokeSarahCallTool } from "../services/sarah/call/sarahCallToolGateway.js";
import { executeSarahCallToolOrchestrated } from "../services/sarah/call/sarahCallToolOrchestrator.js";

process.env.STORAGE_BACKEND = "memory";
process.env.SARAH_CALL_ENABLED = "true";

const UID = "sc01kb-mem";
const PROFILE = { firstName: "Mem" };

async function activePersonalCall() {
    const row = await createCallRecord({ uid: UID, scope: "personal", transcriptConsent: "declined" });
    let call = await loadCall(UID, row.callId);
    call = { ...call, status: "active", connectedAt: new Date().toISOString() };
    await saveCall(call);
    return call;
}

async function run() {
    clearSarahCallsForTests();
    clearSarahCallToolIdempotencyForTests();

    const label = await getSarahCallToolIdempotencyPersistenceLabel();
    assert.equal(label, "memory_local_single_process");

    const call = await activePersonalCall();

    const first = await claimSarahCallToolIdempotency(UID, call.callId, "req-new");
    assert.equal(first.claimed, true);

    await finalizeSarahCallToolIdempotency(UID, call.callId, "req-new", {
        success: true,
        tool: "listKnowledgeSections",
    });

    const dup = await claimSarahCallToolIdempotency(UID, call.callId, "req-new");
    assert.equal(dup.duplicate, true);
    assert.equal(dup.result.success, true);

    clearSarahCallToolIdempotencyForTests();
    await claimSarahCallToolIdempotency(UID, call.callId, "req-inflight");
    const inflight = await claimSarahCallToolIdempotency(UID, call.callId, "req-inflight");
    assert.equal(inflight.inFlight, true);

    await assert.rejects(
        () =>
            invokeSarahCallTool(
                UID,
                call.callId,
                { toolName: "listKnowledgeSections", idempotencyKey: "req-inflight" },
                PROFILE
            ),
        (e) => e.code === "SARAH_CALL_TOOL_IN_FLIGHT"
    );

    setPendingStaleMsForTests(0);
    await claimSarahCallToolIdempotency(UID, call.callId, "req-stale");
    const stale = await claimSarahCallToolIdempotency(UID, call.callId, "req-stale");
    assert.equal(stale.stalePending, true);

    await assert.rejects(
        () =>
            executeSarahCallToolOrchestrated(call, PROFILE, {
                toolName: "listKnowledgeSections",
                idempotencyKey: "req-stale",
            }),
        (e) => e.code === "SARAH_CALL_TOOL_STALE_PENDING"
    );

    setPendingStaleMsForTests(120_000);
    clearSarahCallToolIdempotencyForTests();

    await finalizeSarahCallToolIdempotency(UID, call.callId, "req-fail", {
        success: false,
        code: "SARAH_CALL_TOOL_FAILED",
        error: "boom",
    });
    const failedDup = await claimSarahCallToolIdempotency(UID, call.callId, "req-fail");
    assert.equal(failedDup.duplicate, true);
    assert.equal(failedDup.result.success, false);

    const callB = await activePersonalCall();
    await claimSarahCallToolIdempotency(UID, call.callId, "scope-key");
    await claimSarahCallToolIdempotency(UID, callB.callId, "scope-key");
    const a = await claimSarahCallToolIdempotency(UID, call.callId, "scope-key");
    const b = await claimSarahCallToolIdempotency(UID, callB.callId, "scope-key");
    assert.equal(a.inFlight, true);
    assert.equal(b.inFlight, true);

    let callEnded = await loadCall(UID, call.callId);
    callEnded = { ...callEnded, status: "ended", endedAt: new Date().toISOString() };
    await saveCall(callEnded);
    await assert.rejects(
        () =>
            invokeSarahCallTool(
                UID,
                call.callId,
                { toolName: "listKnowledgeSections", idempotencyKey: "late" },
                PROFILE
            ),
        (e) => e.code === "CALL_NOT_ACTIVE"
    );

    const concurrent = await Promise.all([
        claimSarahCallToolIdempotency(UID, callB.callId, "race-key"),
        claimSarahCallToolIdempotency(UID, callB.callId, "race-key"),
    ]);
    const winners = concurrent.filter((r) => r.claimed).length;
    assert.ok(winners >= 1, "at least one claim should succeed");
    if (winners > 1) {
        console.warn(
            "[sc-01kb] MEMORY race: multiple concurrent claims succeeded — expected; not multi-replica safe"
        );
    }

    console.log("sc-01kb-tool-idempotency-memory.test.mjs OK (memory_local_single_process — not durable)");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});