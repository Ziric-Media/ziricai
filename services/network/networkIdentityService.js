/**
 * SNET-01a — Network Identity Service (foundation): `networkEntities/{snId}` linked to companyId via
 * `networkRefs/org__{companyId}`. Firestore (Admin) when available, in-memory otherwise (tests / STORAGE_BACKEND=memory).
 */
import { mintSnId, SN_ID_KINDS, isValidSnId, snIdKind } from "./snId.js";
import {
    useAdminBackend,
    getDoc,
    setDoc,
    networkEntityRef,
    networkRefDocRef,
    networkCollectionRef,
    getDocs,
    query,
    queryLimit,
    queryWhere,
    runAdminFirestoreTransaction,
} from "../database/firestoreClient.js";
import { NETWORK_ENTITIES } from "../database/schema.js";

export const NETWORK_ENTITY_STATUSES = Object.freeze({
    DRAFT: "draft",
    LISTED: "listed",
    SUSPENDED: "suspended",
});

/** @type {Map<string, object>} */
const memEntities = new Map();
/** @type {Map<string, { snId: string }>} */
const memRefs = new Map();

const memoryStore = {
    async getEntity(snId) {
        return memEntities.get(snId) || null;
    },
    async putEntity(entity) {
        memEntities.set(entity.snId, entity);
    },
    async getRef(refDocId) {
        return memRefs.get(refDocId) || null;
    },
    /** @returns {Promise<{ snId: string }|null>} existing ref when already present, else null after creating */
    async listEntities(limit) {
        return [...memEntities.values()].slice(0, limit);
    },
    async createRefIfAbsent(refDocId, data) {
        const existing = memRefs.get(refDocId);
        if (existing) return existing;
        memRefs.set(refDocId, data);
        return null;
    },
    async deleteRef(refDocId) {
        memRefs.delete(refDocId);
    },
    async findOrgCompanyIdBySnId(snId) {
        const prefix = `${SN_ID_KINDS.ORGANISATION}__`;
        for (const [refDocId, data] of memRefs.entries()) {
            if (data?.snId === snId && refDocId.startsWith(prefix)) {
                return refDocId.slice(prefix.length);
            }
        }
        return null;
    },
};

const firestoreStore = {
    async getEntity(snId) {
        const snap = await getDoc(networkEntityRef(snId));
        return snap.exists() ? snap.data() : null;
    },
    async putEntity(entity) {
        await setDoc(networkEntityRef(entity.snId), entity, { merge: true });
    },
    async getRef(refDocId) {
        const snap = await getDoc(networkRefDocRef(refDocId));
        return snap.exists() ? snap.data() : null;
    },
    async listEntities(limit) {
        const snap = await getDocs(query(networkCollectionRef(NETWORK_ENTITIES.ROOT), queryLimit(limit)));
        return snap.docs.map((d) => d.data());
    },
    async createRefIfAbsent(refDocId, data) {
        return runAdminFirestoreTransaction(async (tx) => {
            const ref = networkRefDocRef(refDocId);
            const snap = await tx.get(ref);
            if (snap.exists()) return snap.data();
            tx.create(ref, data);
            return null;
        });
    },
    async deleteRef() {
        /* production handles are not deleted in SN-02 */
    },
    async findOrgCompanyIdBySnId(snId) {
        const prefix = `${SN_ID_KINDS.ORGANISATION}__`;
        const col = networkCollectionRef(NETWORK_ENTITIES.REFS_ROOT);
        const snap = await getDocs(query(col, queryWhere("snId", "==", snId), queryLimit(8)));
        for (const doc of snap.docs) {
            const refId = typeof doc.id === "string" ? doc.id : "";
            if (refId.startsWith(prefix)) return refId.slice(prefix.length);
        }
        return null;
    },
};

/** @type {typeof memoryStore|null} */
let storeOverride = null;

function store() {
    return storeOverride || (useAdminBackend() ? firestoreStore : memoryStore);
}

export function refDocId(kind, refKey) {
    return `${kind}__${refKey}`;
}

function nowIso() {
    return new Date().toISOString();
}

/**
 * Idempotently create (or return) the org entity for a tenant. Safe to call repeatedly / concurrently.
 * @param {string} companyId
 * @param {{ displayName?: string, status?: string }} [input]
 */
export async function ensureOrgEntity(companyId, input = {}) {
    const cid = String(companyId || "").trim();
    if (!cid) {
        throw Object.assign(new Error("companyId is required."), { status: 400, code: "COMPANY_ID_REQUIRED" });
    }
    const s = store();
    const key = refDocId(SN_ID_KINDS.ORGANISATION, cid);
    const timestamp = nowIso();

    let snId = (await s.getRef(key))?.snId || null;
    if (!snId) {
        const candidate = mintSnId(SN_ID_KINDS.ORGANISATION);
        const existing = await s.createRefIfAbsent(key, { snId: candidate, kind: SN_ID_KINDS.ORGANISATION, companyId: cid, createdAt: timestamp });
        snId = existing?.snId || candidate;
    }

    const current = await s.getEntity(snId);
    if (!current) {
        const entity = {
            snId,
            kind: SN_ID_KINDS.ORGANISATION,
            status: input.status || NETWORK_ENTITY_STATUSES.DRAFT,
            version: 1,
            schemaVersion: NETWORK_ENTITIES.SCHEMA_VERSION,
            refs: { companyId: cid },
            displayName: input.displayName || cid,
            handle: null,
            verification: { state: "unverified" },
            createdAt: timestamp,
            updatedAt: timestamp,
        };
        await s.putEntity(entity);
        return entity;
    }

    const patch = {};
    if (input.displayName && input.displayName !== current.displayName) patch.displayName = input.displayName;
    if (
        input.status &&
        input.status !== current.status &&
        current.status !== NETWORK_ENTITY_STATUSES.SUSPENDED
    ) {
        patch.status = input.status;
    }
    if (!Object.keys(patch).length) return current;
    const next = { ...current, ...patch, version: (current.version || 1) + 1, updatedAt: timestamp };
    await s.putEntity(next);
    return next;
}

/**
 * Explicit status change (suspend / reinstate / list / delist) — the only path allowed to move an entity
 * out of `suspended`. Callers (platform routes) audit the decision and invalidate directory caches.
 * @param {string} companyId
 * @param {"draft"|"listed"|"suspended"} status
 * @param {{ reason?: string|null, actor?: string|null }} [meta]
 */
export async function setOrgEntityStatus(companyId, status, meta = {}) {
    if (!Object.values(NETWORK_ENTITY_STATUSES).includes(status)) {
        throw Object.assign(new Error(`Invalid entity status: ${status}`), { status: 400, code: "ENTITY_STATUS_INVALID" });
    }
    const current = await ensureOrgEntity(companyId);
    if (current.status === status) return current;
    const next = {
        ...current,
        status,
        statusReason: meta.reason || null,
        statusChangedBy: meta.actor || null,
        statusChangedAt: nowIso(),
        version: (current.version || 1) + 1,
        updatedAt: nowIso(),
    };
    await store().putEntity(next);
    return next;
}

/**
 * Mirror the verification summary on the entity (`verification.state` etc.). The case record in
 * `networkVerificationCases` stays the system of record; this is the denormalised badge state.
 * @param {string} companyId
 * @param {{ state: string, caseId?: string|null, level?: string|null, checked?: string[], verifiedAt?: string|null }} verification
 */
export async function setOrgEntityVerification(companyId, verification) {
    const current = await ensureOrgEntity(companyId);
    const next = {
        ...current,
        verification: { ...verification },
        version: (current.version || 1) + 1,
        updatedAt: nowIso(),
    };
    await store().putEntity(next);
    return next;
}

/**
 * All org entities (memory: everything; Firestore: capped scan). Used by platform stats / backfill reports.
 * @param {{ limit?: number }} [opts]
 */
export async function listOrgEntities({ limit = 1000 } = {}) {
    const s = store();
    if (typeof s.listEntities === "function") return s.listEntities(limit);
    return [];
}

/** @param {string} snId */
export async function getEntityBySnId(snId) {
    if (!isValidSnId(snId)) return null;
    return store().getEntity(snId);
}

/**
 * Resolve a business (org) entity for officer verification — by SN-ID and/or tenant id.
 * Repairs missing refs.companyId from networkRefs when possible.
 * @param {string} snId
 * @param {string} [companyIdHint]
 * @returns {Promise<{ entity: object, companyId: string }|null>}
 */
export async function resolveOrgEntityForVerification(snId, companyIdHint = "") {
    const hint = String(companyIdHint || "").trim();
    let id = String(snId || "").trim();
    let entity = isValidSnId(id) ? await getEntityBySnId(id) : null;
    if (!entity && hint) {
        entity = await getOrgEntityByCompanyId(hint);
        if (entity) id = entity.snId;
    }
    if (!entity) return null;

    const kind = snIdKind(entity.snId);
    if (kind === SN_ID_KINDS.PERSON) {
        throw Object.assign(new Error("The blue verified badge is for businesses on Sarah Network, not personal member profiles."), {
            status: 422,
            code: "VERIFICATION_NOT_APPLICABLE",
        });
    }
    if (kind !== SN_ID_KINDS.ORGANISATION) {
        throw Object.assign(new Error("Verification badge applies to organisation entities only."), {
            status: 422,
            code: "VERIFICATION_NOT_APPLICABLE",
        });
    }

    let companyId = entity.refs?.companyId || hint || null;
    if (!companyId && typeof store().findOrgCompanyIdBySnId === "function") {
        companyId = await store().findOrgCompanyIdBySnId(entity.snId);
        if (companyId) {
            entity = { ...entity, refs: { ...(entity.refs || {}), companyId } };
            await store().putEntity(entity);
        }
    }
    if (!companyId) {
        throw Object.assign(
            new Error("This organisation is not linked to a tenant. Publish a Company Portal listing or run network backfill first."),
            { status: 422, code: "ORGANISATION_NOT_LINKED" }
        );
    }
    return { entity, companyId };
}

/** @param {string} companyId */
export async function getOrgEntityByCompanyId(companyId) {
    const cid = String(companyId || "").trim();
    if (!cid) return null;
    const ref = await store().getRef(refDocId(SN_ID_KINDS.ORGANISATION, cid));
    return ref?.snId ? store().getEntity(ref.snId) : null;
}

/**
 * Idempotently create (or return) the person entity for a Sarah App consumer uid.
 * @param {string} uid Firebase Auth uid
 * @param {{ displayName?: string, status?: string }} [input]
 */
export async function ensurePersonEntity(uid, input = {}) {
    const id = String(uid || "").trim();
    if (!id) {
        throw Object.assign(new Error("uid is required."), { status: 400, code: "UID_REQUIRED" });
    }
    const s = store();
    const key = refDocId(SN_ID_KINDS.PERSON, id);
    const timestamp = nowIso();

    let snId = (await s.getRef(key))?.snId || null;
    if (!snId) {
        const candidate = mintSnId(SN_ID_KINDS.PERSON);
        const existing = await s.createRefIfAbsent(key, {
            snId: candidate,
            kind: SN_ID_KINDS.PERSON,
            uid: id,
            createdAt: timestamp,
        });
        snId = existing?.snId || candidate;
    }

    const current = await s.getEntity(snId);
    if (!current) {
        const entity = {
            snId,
            kind: SN_ID_KINDS.PERSON,
            entityKind: "person",
            status: input.status || NETWORK_ENTITY_STATUSES.DRAFT,
            version: 1,
            schemaVersion: NETWORK_ENTITIES.SCHEMA_VERSION,
            refs: { uid: id },
            displayName: input.displayName || "Member",
            handle: null,
            verification: { state: "unverified" },
            createdAt: timestamp,
            updatedAt: timestamp,
        };
        await s.putEntity(entity);
        return entity;
    }

    const patch = {};
    if (input.displayName && input.displayName !== current.displayName) patch.displayName = input.displayName;
    if (
        input.status &&
        input.status !== current.status &&
        current.status !== NETWORK_ENTITY_STATUSES.SUSPENDED
    ) {
        patch.status = input.status;
    }
    if (!Object.keys(patch).length) return current;
    const next = { ...current, ...patch, version: (current.version || 1) + 1, updatedAt: timestamp };
    await s.putEntity(next);
    return next;
}

/** @param {string} uid */
export async function getPersonEntityByUid(uid) {
    const id = String(uid || "").trim();
    if (!id) return null;
    const ref = await store().getRef(refDocId(SN_ID_KINDS.PERSON, id));
    return ref?.snId ? store().getEntity(ref.snId) : null;
}

/**
 * Patch fields on the person entity (handle, status, displayName, …).
 * @param {string} uid
 * @param {object} fields
 */
export async function patchPersonEntity(uid, fields = {}) {
    const current = await getPersonEntityByUid(uid);
    if (!current) {
        throw Object.assign(new Error("Person entity not found."), { status: 404, code: "ENTITY_NOT_FOUND" });
    }
    const allowed = ["displayName", "handle", "status", "verification"];
    const patch = {};
    for (const key of allowed) {
        if (fields[key] !== undefined) patch[key] = fields[key];
    }
    if (!Object.keys(patch).length) return current;
    const next = {
        ...current,
        ...patch,
        version: (current.version || 1) + 1,
        updatedAt: nowIso(),
    };
    await store().putEntity(next);
    return next;
}

/** @param {string} normalizedHandle lowercase handle (no @) */
export async function getSnIdByNetworkHandle(normalizedHandle) {
    const h = String(normalizedHandle || "").trim().toLowerCase();
    if (!h) return null;
    const ref = await store().getRef(refDocId("handle", h));
    return ref?.snId || null;
}

/**
 * Reserve or release a global handle → snId mapping (create-if-absent).
 * @returns {Promise<string|null>} existing snId if handle already taken by another entity
 */
export async function claimNetworkHandleRef(normalizedHandle, snId) {
    const h = String(normalizedHandle || "").trim().toLowerCase();
    if (!h || !isValidSnId(snId)) {
        throw Object.assign(new Error("Invalid handle claim."), { status: 400, code: "HANDLE_INVALID" });
    }
    const existing = await store().createRefIfAbsent(refDocId("handle", h), {
        snId,
        kind: "handle",
        handle: h,
        createdAt: nowIso(),
    });
    if (existing && existing.snId !== snId) return existing.snId;
    return null;
}

/** @param {string} normalizedHandle */
export async function releaseNetworkHandleRef(normalizedHandle, snId) {
    const h = String(normalizedHandle || "").trim().toLowerCase();
    if (!h) return;
    const ref = await store().getRef(refDocId("handle", h));
    if (ref?.snId === snId && typeof store().deleteRef === "function") {
        await store().deleteRef(refDocId("handle", h));
    }
}

/** Best-effort hook for provisioning/publish paths — never throws. */
export async function ensureOrgEntitySafe(companyId, input = {}) {
    try {
        return await ensureOrgEntity(companyId, input);
    } catch (err) {
        console.warn("[networkIdentityService] ensureOrgEntity failed:", err.message);
        return null;
    }
}

export function clearNetworkEntitiesForTests() {
    memEntities.clear();
    memRefs.clear();
}

/** @param {typeof memoryStore|null} override */
export function setNetworkEntityStoreForTests(override) {
    storeOverride = override;
}
