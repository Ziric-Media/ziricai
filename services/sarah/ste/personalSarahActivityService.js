/**
 * STE-06 — Personal Sarah Activity & Context Engine (consumer-private).
 */
import { randomUUID } from "node:crypto";
import { PERSONAL_SARAH_COLLECTIONS } from "../../database/schema.js";
import {
    personalSarahDocRef,
    personalSarahCollectionRef,
    setDoc,
    getDocs,
    query,
    queryOrderBy,
    queryLimit,
    useAdminBackend,
} from "../../database/firestoreClient.js";

const memoryEvents = new Map();

function eventKey(uid, eventId) {
    return `${uid}:${eventId}`;
}

function normalizeEvent(docId, data) {
    if (!data) return null;
    return {
        eventId: data.eventId || docId,
        uid: data.uid,
        source: data.source,
        eventType: data.eventType,
        entityType: data.entityType || null,
        entityId: data.entityId || null,
        timestamp: data.timestamp || data.createdAt || new Date().toISOString(),
        visibility: data.visibility || "private",
        summary: String(data.summary || "").slice(0, 500),
        status: data.status || "succeeded",
        idempotencyKey: data.idempotencyKey || null,
        meta: data.meta && typeof data.meta === "object" ? data.meta : {},
    };
}

/**
 * @param {object} input
 */
export async function publishPersonalActivityEvent(input) {
    const uid = String(input.uid || "").trim();
    if (!uid) throw Object.assign(new Error("uid required"), { status: 400, code: "UID_REQUIRED" });
    const idempotencyKey = String(input.idempotencyKey || "").trim();
    if (idempotencyKey) {
        for (const ev of memoryEvents.values()) {
            if (ev.uid === uid && ev.idempotencyKey === idempotencyKey) return ev;
        }
        if (useAdminBackend()) {
            const col = personalSarahCollectionRef(uid, PERSONAL_SARAH_COLLECTIONS.ACTIVITY);
            const snap = await getDocs(query(col, queryLimit(200)));
            for (const d of snap.docs) {
                const row = d.data();
                if (row.idempotencyKey === idempotencyKey) return normalizeEvent(d.id, row);
            }
        }
    }
    const eventId = String(input.eventId || `evt-${randomUUID()}`);
    const row = {
        eventId,
        uid,
        source: String(input.source || "sarah_app").slice(0, 40),
        eventType: String(input.eventType || "activity").slice(0, 80),
        entityType: input.entityType ? String(input.entityType) : null,
        entityId: input.entityId ? String(input.entityId) : null,
        timestamp: input.timestamp || new Date().toISOString(),
        visibility: input.visibility === "system" ? "system" : "private",
        summary: String(input.summary || "").slice(0, 500),
        status: String(input.status || "succeeded").slice(0, 24),
        idempotencyKey: idempotencyKey || null,
        meta: input.meta && typeof input.meta === "object" ? input.meta : {},
        createdAt: Date.now(),
    };
    memoryEvents.set(eventKey(uid, eventId), row);
    if (useAdminBackend()) {
        await setDoc(personalSarahDocRef(uid, PERSONAL_SARAH_COLLECTIONS.ACTIVITY, eventId), row, { merge: true });
    }
    return normalizeEvent(eventId, row);
}

/**
 * @param {string} uid
 * @param {{ limit?: number, since?: string, source?: string, query?: string }} [options]
 */
export async function listPersonalActivityEvents(uid, options = {}) {
    if (!uid) return [];
    const limit = Math.min(Math.max(Number(options.limit) || 40, 1), 100);
    const sinceMs = options.since ? Date.parse(options.since) : null;
    const q = String(options.query || "").trim().toLowerCase();
    const sourceFilter = options.source ? String(options.source) : null;

    let rows = [];
    if (useAdminBackend()) {
        const col = personalSarahCollectionRef(uid, PERSONAL_SARAH_COLLECTIONS.ACTIVITY);
        const snap = await getDocs(query(col, queryOrderBy("createdAt", "desc"), queryLimit(limit)));
        rows = snap.docs.map((d) => normalizeEvent(d.id, d.data()));
    } else {
        rows = [...memoryEvents.values()].filter((e) => e.uid === uid);
        rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    return rows
        .filter((e) => {
            if (sourceFilter && e.source !== sourceFilter) return false;
            if (sinceMs && Date.parse(e.timestamp) < sinceMs) return false;
            if (q) {
                const hay = `${e.summary} ${e.eventType} ${e.entityId || ""} ${e.source}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        })
        .slice(0, limit);
}

export function clearPersonalActivityForTests() {
    memoryEvents.clear();
}