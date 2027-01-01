/**
 * SC-01J / SC-01K — Idempotent tool execution per call (duplicates / interrupted retries).
 * In-process L1 cache + durable `toolIdempotencyCache` on the call row (multi-replica safe with Firestore transactions).
 */
import { PERSONAL_SARAH_COLLECTIONS } from "../../database/schema.js";
import {
    adminFirestoreTransactionsAvailable,
    personalSarahDocRef,
    runAdminFirestoreTransaction,
} from "../../database/firestoreClient.js";
import { loadCall, saveCall } from "./sarahCallStore.js";

/** @type {Map<string, Map<string, object>>} */
const resultsByCall = new Map();

const MAX_CACHE_ENTRIES = 64;
const DEFAULT_PENDING_STALE_MS = 120_000;
/** @type {number} */
let pendingStaleMs = DEFAULT_PENDING_STALE_MS;

function memBucket(callId) {
    const id = String(callId || "").trim();
    if (!resultsByCall.has(id)) resultsByCall.set(id, new Map());
    return resultsByCall.get(id);
}

function pruneIdempotencyCache(cache = {}) {
    const keys = Object.keys(cache);
    if (keys.length <= MAX_CACHE_ENTRIES) return cache;
    const sorted = keys.sort((a, b) => String(cache[a]?.at || "").localeCompare(String(cache[b]?.at || "")));
    const next = { ...cache };
    for (let i = 0; i < sorted.length - MAX_CACHE_ENTRIES; i += 1) delete next[sorted[i]];
    return next;
}

/**
 * @param {string} callId
 * @param {string} idempotencyKey
 */
export function getSarahCallToolIdempotentResult(callId, idempotencyKey) {
    const key = String(idempotencyKey || "").trim();
    if (!key) return null;
    return memBucket(callId).get(key) || null;
}

function rememberMemory(callId, idempotencyKey, result) {
    const key = String(idempotencyKey || "").trim();
    if (!key) return;
    const map = memBucket(callId);
    if (!map.has(key)) map.set(key, result);
}

function readCacheEntry(cache, key) {
    const entry = cache?.[key];
    if (!entry) return null;
    if (entry.status === "done" && entry.result) return { duplicate: true, result: entry.result };
    if (entry.result && entry.status !== "pending") return { duplicate: true, result: entry.result };
    if (entry.status === "pending") {
        const age = Date.now() - Date.parse(entry.at || 0);
        if (age < pendingStaleMs) return { inFlight: true };
        return {
            stalePending: true,
            code: "SARAH_CALL_TOOL_STALE_PENDING",
        };
    }
    return null;
}

/**
 * SC-01K-B — How claims are persisted (for ops/docs; not a durability guarantee).
 * @returns {Promise<"firestore_admin_transaction"|"memory_local_single_process">}
 */
export async function getSarahCallToolIdempotencyPersistenceLabel() {
    if (await adminFirestoreTransactionsAvailable()) return "firestore_admin_transaction";
    return "memory_local_single_process";
}

/**
 * @returns {Promise<{ claimed?: boolean, duplicate?: boolean, inFlight?: boolean, result?: object }>}
 */
export async function claimSarahCallToolIdempotency(uid, callId, idempotencyKey) {
    const key = String(idempotencyKey || "").trim();
    if (!key) return { claimed: true };

    const l1 = getSarahCallToolIdempotentResult(callId, key);
    if (l1) return { duplicate: true, result: l1 };

    if (await adminFirestoreTransactionsAvailable()) {
        const ref = personalSarahDocRef(uid, PERSONAL_SARAH_COLLECTIONS.CALLS, callId);
        return runAdminFirestoreTransaction(async (tx) => {
            const snap = await tx.get(ref);
            if (!snap.exists()) {
                throw Object.assign(new Error("Call not found"), { status: 404, code: "CALL_NOT_FOUND" });
            }
            const data = snap.data() || {};
            const cache = { ...(data.toolIdempotencyCache || {}) };
            const prior = readCacheEntry(cache, key);
            if (prior?.duplicate) return prior;
            if (prior?.inFlight) return { inFlight: true };
            if (prior?.stalePending) return prior;
            cache[key] = { status: "pending", at: new Date().toISOString() };
            tx.update(ref, {
                toolIdempotencyCache: pruneIdempotencyCache(cache),
                updatedAt: new Date().toISOString(),
            });
            return { claimed: true };
        });
    }

    const call = await loadCall(uid, callId);
    if (!call) {
        throw Object.assign(new Error("Call not found"), { status: 404, code: "CALL_NOT_FOUND" });
    }
    if (!call.toolIdempotencyCache || typeof call.toolIdempotencyCache !== "object") {
        call.toolIdempotencyCache = {};
    }
    const prior = readCacheEntry(call.toolIdempotencyCache, key);
    if (prior?.duplicate) {
        rememberMemory(callId, key, prior.result);
        return prior;
    }
    if (prior?.inFlight) return { inFlight: true };
    if (prior?.stalePending) return prior;

    call.toolIdempotencyCache[key] = { status: "pending", at: new Date().toISOString() };
    call.toolIdempotencyCache = pruneIdempotencyCache(call.toolIdempotencyCache);
    await saveCall(call);
    return { claimed: true };
}

/**
 * @param {object} result
 */
export async function finalizeSarahCallToolIdempotency(uid, callId, idempotencyKey, result) {
    const key = String(idempotencyKey || "").trim();
    if (!key) return;
    rememberMemory(callId, key, result);

    if (await adminFirestoreTransactionsAvailable()) {
        const ref = personalSarahDocRef(uid, PERSONAL_SARAH_COLLECTIONS.CALLS, callId);
        await runAdminFirestoreTransaction(async (tx) => {
            const snap = await tx.get(ref);
            if (!snap.exists()) return;
            const data = snap.data() || {};
            const cache = { ...(data.toolIdempotencyCache || {}) };
            cache[key] = {
                status: "done",
                at: new Date().toISOString(),
                result,
            };
            tx.update(ref, {
                toolIdempotencyCache: pruneIdempotencyCache(cache),
                updatedAt: new Date().toISOString(),
            });
        });
        return;
    }

    const call = await loadCall(uid, callId);
    if (!call) return;
    if (!call.toolIdempotencyCache || typeof call.toolIdempotencyCache !== "object") {
        call.toolIdempotencyCache = {};
    }
    call.toolIdempotencyCache[key] = {
        status: "done",
        at: new Date().toISOString(),
        result,
    };
    call.toolIdempotencyCache = pruneIdempotencyCache(call.toolIdempotencyCache);
    await saveCall(call);
}

/** @deprecated use finalizeSarahCallToolIdempotency */
export function rememberSarahCallToolResult(callId, idempotencyKey, result) {
    rememberMemory(callId, idempotencyKey, result);
}

export function clearSarahCallToolIdempotencyForTests() {
    resultsByCall.clear();
    pendingStaleMs = DEFAULT_PENDING_STALE_MS;
}

/** @param {number} ms */
export function setPendingStaleMsForTests(ms) {
    const n = Number(ms);
    pendingStaleMs = Number.isFinite(n) ? Math.max(0, n) : DEFAULT_PENDING_STALE_MS;
}