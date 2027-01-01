/**
 * SC-03 — Sarah Call persistence (memory + optional Firestore).
 */
import { randomUUID, createHash } from "node:crypto";
import { PERSONAL_SARAH_COLLECTIONS } from "../../database/schema.js";
import {
    personalSarahDocRef,
    personalSarahCollectionRef,
    getDoc,
    setDoc,
    getDocs,
    query,
    queryOrderBy,
    queryLimit,
    useAdminBackend,
} from "../../database/firestoreClient.js";

/** @type {Map<string, object>} */
const memoryCalls = new Map();
/** @type {Map<string, object>} */
const memoryPrefs = new Map();

function memKey(uid, callId) {
    return `${uid}::${callId}`;
}

export function createCallId() {
    return `call_${randomUUID().replace(/-/g, "").slice(0, 18)}`;
}

function normalizeCall(docId, data, uid) {
    if (!data) return null;
    return {
        callId: docId,
        uid: data.uid || uid,
        scope: data.scope || "personal",
        companyId: data.companyId || null,
        companyName: data.companyName || null,
        conversationId: data.conversationId || null,
        relatedSessionId: data.relatedSessionId || null,
        status: data.status || "connecting",
        transcriptConsent: data.transcriptConsent || "declined",
        consentAt: data.consentAt || null,
        consentRemember: Boolean(data.consentRemember),
        startedAt: data.startedAt || null,
        connectedAt: data.connectedAt || null,
        endedAt: data.endedAt || null,
        durationSec: Number(data.durationSec) || 0,
        failureCode: data.failureCode || null,
        providerSessionRef: data.providerSessionRef || null,
        providerHangupAt: data.providerHangupAt || null,
        providerHangupStatus: data.providerHangupStatus || null,
        realtimeModel: data.realtimeModel || null,
        usageTurnId: data.usageTurnId || null,
        usageFinalizedAt: data.usageFinalizedAt || null,
        usageSummary: data.usageSummary || null,
        toolExecutionLog: Array.isArray(data.toolExecutionLog) ? data.toolExecutionLog : [],
        toolIdempotencyCache:
            data.toolIdempotencyCache && typeof data.toolIdempotencyCache === "object"
                ? data.toolIdempotencyCache
                : {},
        transcriptStatus: data.transcriptStatus || "none",
        transcriptSegments: Array.isArray(data.transcriptSegments) ? data.transcriptSegments : [],
        createdAt: data.createdAt || new Date().toISOString(),
        updatedAt: data.updatedAt || new Date().toISOString(),
    };
}

async function persistCall(row) {
    memoryCalls.set(memKey(row.uid, row.callId), row);
    if (!useAdminBackend()) return row;
    const ref = personalSarahDocRef(row.uid, PERSONAL_SARAH_COLLECTIONS.CALLS, row.callId);
    await setDoc(ref, {
        ...row,
        transcriptSegments: row.transcriptConsent === "granted" ? row.transcriptSegments : [],
    });
    return row;
}

export async function loadCall(uid, callId) {
    const key = memKey(uid, callId);
    if (memoryCalls.has(key)) return memoryCalls.get(key);
    if (!useAdminBackend()) return null;
    const snap = await getDoc(personalSarahDocRef(uid, PERSONAL_SARAH_COLLECTIONS.CALLS, callId));
    if (!snap.exists()) return null;
    const row = normalizeCall(callId, snap.data(), uid);
    memoryCalls.set(key, row);
    return row;
}

export async function saveCall(row) {
    row.updatedAt = new Date().toISOString();
    return persistCall(row);
}

export async function createCallRecord(input) {
    const now = new Date().toISOString();
    const row = {
        callId: input.callId || createCallId(),
        uid: input.uid,
        scope: input.scope === "company" ? "company" : "personal",
        companyId: input.companyId || null,
        companyName: input.companyName || null,
        conversationId: input.conversationId || null,
        relatedSessionId: input.relatedSessionId || null,
        status: "connecting",
        transcriptConsent: input.transcriptConsent === "granted" ? "granted" : "declined",
        consentAt: now,
        consentRemember: Boolean(input.consentRemember),
        startedAt: now,
        connectedAt: null,
        endedAt: null,
        durationSec: 0,
        failureCode: null,
        providerSessionRef: null,
        transcriptStatus: input.transcriptConsent === "granted" ? "pending" : "withheld",
        transcriptSegments: [],
        createdAt: now,
        updatedAt: now,
    };
    if (row.consentRemember) {
        memoryPrefs.set(input.uid, {
            transcriptConsent: row.transcriptConsent,
            updatedAt: now,
        });
    }
    return saveCall(row);
}

export function getRememberedTranscriptConsent(uid) {
    const p = memoryPrefs.get(uid);
    return p?.transcriptConsent || null;
}

export async function listCallsForUser(uid, { limit = 40 } = {}) {
    const cap = Math.min(Math.max(Number(limit) || 40, 1), 100);
    if (useAdminBackend()) {
        const col = personalSarahCollectionRef(uid, PERSONAL_SARAH_COLLECTIONS.CALLS);
        const snap = await getDocs(query(col, queryOrderBy("startedAt", "desc"), queryLimit(cap)));
        const rows = [];
        for (const d of snap.docs) {
            const row = normalizeCall(d.id, d.data(), uid);
            memoryCalls.set(memKey(uid, row.callId), row);
            rows.push(publicCallView(row));
        }
        return rows;
    }
    const rows = [];
    for (const [key, row] of memoryCalls) {
        if (!key.startsWith(`${uid}::`)) continue;
        rows.push(publicCallView(row));
    }
    return rows.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt))).slice(0, cap);
}

export function publicCallView(row) {
    const consent = row.transcriptConsent === "granted";
    return {
        callId: row.callId,
        scope: row.scope,
        companyId: row.companyId,
        companyName: row.companyName,
        conversationId: row.conversationId,
        relatedSessionId: row.relatedSessionId,
        status: row.status,
        startedAt: row.startedAt,
        endedAt: row.endedAt,
        durationSec: row.durationSec,
        failureCode: row.failureCode,
        transcriptAvailable: consent && row.transcriptStatus === "ready" && row.transcriptSegments?.length > 0,
        transcriptConsent: row.transcriptConsent,
        usageSummary: row.usageSummary || null,
    };
}

export function publicCallDetail(row) {
    const base = publicCallView(row);
    if (row.transcriptConsent !== "granted") {
        return { ...base, transcriptSegments: [] };
    }
    return {
        ...base,
        transcriptSegments: row.transcriptSegments || [],
    };
}

const STALE_CONNECTING_MS = 90_000;
const STALE_ACTIVE_MS = 45_000;

/** @param {object} row */
export function isCallSessionStale(row) {
    if (!row) return false;
    const now = Date.now();
    const anchor = Date.parse(row.updatedAt || row.connectedAt || row.startedAt || 0);
    if (!Number.isFinite(anchor)) return false;
    const age = now - anchor;
    if (row.status === "connecting") return age > STALE_CONNECTING_MS;
    if (["active", "reconnecting"].includes(row.status)) return age > STALE_ACTIVE_MS;
    return false;
}

export async function findActiveCallForUser(uid, { includeStale = false } = {}) {
    const rows = await listCallsForUser(uid, { limit: 20 });
    const active = rows.find((r) => ["connecting", "active", "reconnecting"].includes(r.status));
    if (!active) return null;
    const row = await loadCall(uid, active.callId);
    if (!includeStale && row && isCallSessionStale(row)) return null;
    return row;
}

export function safetyIdentifierForUid(uid) {
    return createHash("sha256").update(String(uid || "")).digest("hex").slice(0, 32);
}

export function clearSarahCallsForTests() {
    memoryCalls.clear();
    memoryPrefs.clear();
}