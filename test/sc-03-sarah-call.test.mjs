/**
 * SC-03 — Sarah Call gateway and store (memory mode).
 */
import assert from "node:assert/strict";
import { getSarahCallPublicConfig } from "../services/sarah/call/sarahCallService.js";
import {
    clearSarahCallsForTests,
    createCallRecord,
    loadCall,
    listCallsForUser,
    saveCall,
} from "../services/sarah/call/sarahCallStore.js";
import { endSarahCall, heartbeatSarahCall, startSarahCall } from "../services/sarah/call/sarahCallService.js";

process.env.STORAGE_BACKEND = "memory";
process.env.SARAH_CALL_ENABLED = "true";

const UID = "sc03-user";

async function run() {
    clearSarahCallsForTests();
    const cfg = getSarahCallPublicConfig();
    assert.equal(cfg.enabled, true);
    assert.equal(typeof cfg.maxDurationSec, "number");

    const row = await createCallRecord({
        uid: UID,
        scope: "personal",
        transcriptConsent: "granted",
        consentRemember: true,
    });
    assert.ok(row.callId);
    assert.equal(row.status, "connecting");

    const loaded = await loadCall(UID, row.callId);
    assert.equal(loaded.uid, UID);

    const active = { ...loaded, status: "active", connectedAt: new Date().toISOString() };
    await saveCall(active);

    const hb = await heartbeatSarahCall(UID, row.callId);
    assert.equal(hb.active, true);

    const ended = await endSarahCall(UID, row.callId, {
        transcriptSegments: [
            { ts: "0:05", role: "user", text: "Hello Sarah" },
            { ts: "0:10", role: "assistant", text: "Hi there" },
        ],
    });
    assert.equal(ended.transcriptAvailable, true);
    assert.equal(ended.transcriptSegments.length, 2);

    const history = await listCallsForUser(UID);
    assert.ok(history.some((c) => c.callId === row.callId));

    await assert.rejects(
        () => startSarahCall(UID, {}, { scope: "personal" }),
        (err) => err.code === "SDP_REQUIRED"
    );

    console.log("sc-03-sarah-call.test.mjs OK");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});