/**
 * SC-01K-B — Firestore Admin transaction idempotency (emulator or isolated staging only).
 */
if (process.env.SC01KB_FIRESTORE === "1") {
    process.env.STORAGE_BACKEND = "firestore";
    process.env.ZIRICAI_FIREBASE_EMULATOR = "1";
    process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "demo-sc01kb";
    process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
    process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
    for (const key of [
        "FIREBASE_PRIVATE_KEY",
        "FIREBASE_CLIENT_EMAIL",
        "GOOGLE_APPLICATION_CREDENTIALS_JSON",
        "GOOGLE_APPLICATION_CREDENTIALS",
    ]) {
        delete process.env[key];
    }
}

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getFirebaseEmulatorConfig } from "../services/database/firestoreAdmin.js";
import {
    adminFirestoreTransactionsAvailable,
    deleteDoc,
    personalSarahDocRef,
} from "../services/database/firestoreClient.js";
import { PERSONAL_SARAH_COLLECTIONS } from "../services/database/schema.js";
import { createCallRecord, loadCall, saveCall } from "../services/sarah/call/sarahCallStore.js";
import {
    claimSarahCallToolIdempotency,
    clearSarahCallToolIdempotencyForTests,
    finalizeSarahCallToolIdempotency,
    getSarahCallToolIdempotencyPersistenceLabel,
} from "../services/sarah/call/sarahCallToolIdempotency.js";

function confirmEmulatorTarget() {
    const cfg = getFirebaseEmulatorConfig();
    assert.ok(cfg, "ZIRICAI_FIREBASE_EMULATOR=1 with demo-* project and loopback hosts");
    assert.ok(cfg.projectId.startsWith("demo-"), "must not target production project id");
    assert.ok(String(process.env.FIRESTORE_EMULATOR_HOST || "").includes("127.0.0.1"), "emulator host");
    console.log("[sc-01kb-firestore] target", {
        projectId: cfg.projectId,
        firestoreHost: process.env.FIRESTORE_EMULATOR_HOST,
        storageBackend: process.env.STORAGE_BACKEND,
    });
}

async function main() {
    if (process.env.SC01KB_FIRESTORE !== "1") {
        console.log(
            "SKIP sc-01kb-tool-idempotency-firestore.test.mjs — set SC01KB_FIRESTORE=1 with Firestore Admin (emulator or creds)"
        );
        process.exit(0);
    }

    confirmEmulatorTarget();

    const label = await getSarahCallToolIdempotencyPersistenceLabel();
    const txOk = await adminFirestoreTransactionsAvailable();
    if (!txOk || label !== "firestore_admin_transaction") {
        console.error(
            "FAIL sc-01kb-firestore: SC01KB_FIRESTORE=1 but persistence is",
            label,
            "(need STORAGE_BACKEND=firestore + Admin SDK + emulator)"
        );
        process.exit(2);
    }

    clearSarahCallToolIdempotencyForTests();
    const uid = `sc01kb_fs_${randomUUID().slice(0, 8)}`;
    const row = await createCallRecord({ uid, scope: "personal", transcriptConsent: "declined" });
    let call = await loadCall(uid, row.callId);
    call = { ...call, status: "active", connectedAt: new Date().toISOString(), toolIdempotencyCache: {} };
    await saveCall(call);

    const key = "fs-req-1";
    const first = await claimSarahCallToolIdempotency(uid, row.callId, key);
    assert.equal(first.claimed, true);

    const inflight = await claimSarahCallToolIdempotency(uid, row.callId, key);
    assert.equal(inflight.inFlight, true);

    const concurrent = await Promise.all(
        Array.from({ length: 12 }, () => claimSarahCallToolIdempotency(uid, row.callId, "fs-race"))
    );
    const claimed = concurrent.filter((r) => r.claimed).length;
    const inFlight = concurrent.filter((r) => r.inFlight).length;
    assert.equal(claimed, 1, "Firestore transaction path must allow exactly one winner");
    assert.ok(inFlight >= 1, "losers should observe in-flight pending state");

    await finalizeSarahCallToolIdempotency(uid, row.callId, key, { success: true, tool: "t1" });
    const done = await claimSarahCallToolIdempotency(uid, row.callId, key);
    assert.equal(done.duplicate, true);

    try {
        const ref = personalSarahDocRef(uid, PERSONAL_SARAH_COLLECTIONS.CALLS, row.callId);
        await deleteDoc(ref);
    } catch {
        /* best-effort cleanup */
    }

    console.log("sc-01kb-tool-idempotency-firestore.test.mjs OK (firestore_admin_transaction)");
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});