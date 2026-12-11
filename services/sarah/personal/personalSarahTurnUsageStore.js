/**
 * SARAH-COST-01 — persist per-turn usage (uid-scoped; no message content).
 */
import { PERSONAL_SARAH_COLLECTIONS } from "../../database/schema.js";
import {
    personalSarahDocRef,
    getDoc,
    setDoc,
    useAdminBackend,
    serverTimestamp,
} from "../../database/firestoreClient.js";

const TURN_COLLECTION = PERSONAL_SARAH_COLLECTIONS.USAGE_TURNS;
const MEMORY_CAP = 200;

/** @type {Map<string, object>} */
const memoryByTurnId = new Map();
/** @type {Map<string, string[]>} */
const memoryIndexByUid = new Map();

function indexKey(uid) {
    return String(uid || "");
}

/**
 * @param {object} record
 * @returns {Promise<{ ok: boolean, duplicate?: boolean, turnId?: string }>}
 */
export async function persistPersonalSarahTurnUsage(record) {
    const turnId = String(record?.turnId || "").trim();
    const uid = String(record?.uid || "").trim();
    if (!turnId || !uid) return { ok: false };

    if (!useAdminBackend()) {
        if (memoryByTurnId.has(turnId)) {
            return { ok: true, duplicate: true, turnId };
        }
        memoryByTurnId.set(turnId, { ...record, storedAt: new Date().toISOString() });
        const list = memoryIndexByUid.get(indexKey(uid)) || [];
        memoryIndexByUid.set(indexKey(uid), [turnId, ...list.filter((id) => id !== turnId)].slice(0, MEMORY_CAP));
        return { ok: true, turnId };
    }

    const ref = personalSarahDocRef(uid, TURN_COLLECTION, turnId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
        return { ok: true, duplicate: true, turnId };
    }
    await setDoc(ref, {
        ...record,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });
    return { ok: true, turnId };
}

/**
 * @param {string} uid
 * @param {string} turnId
 */
export async function getPersonalSarahTurnUsage(uid, turnId) {
    const u = String(uid || "").trim();
    const t = String(turnId || "").trim();
    if (!u || !t) return null;
    if (!useAdminBackend()) {
        const row = memoryByTurnId.get(t);
        return row && row.uid === u ? row : null;
    }
    const ref = personalSarahDocRef(u, TURN_COLLECTION, t);
    const snap = await getDoc(ref);
    return snap.exists() ? snap.data() : null;
}

/**
 * @param {string} uid
 * @param {{ limit?: number }} [opts]
 */
export async function listPersonalSarahTurnUsage(uid, opts = {}) {
    const limit = Math.min(Math.max(Number(opts.limit) || 20, 1), 50);
    if (!useAdminBackend()) {
        const ids = (memoryIndexByUid.get(indexKey(uid)) || []).slice(0, limit);
        return ids.map((id) => memoryByTurnId.get(id)).filter(Boolean);
    }
    // Firestore list without composite index: rely on client export API later; for now return empty unless single get.
    return [];
}

export function clearPersonalSarahTurnUsageStoreForTests() {
    memoryByTurnId.clear();
    memoryIndexByUid.clear();
}

export const PERSONAL_SARAH_USAGE_TURNS_COLLECTION = TURN_COLLECTION;