/**
 * SN-02 — Scoped delegation grants (person or org network profiles).
 */
import { randomUUID } from "node:crypto";
import { NETWORK_COLLECTIONS } from "../database/schema.js";
import { createNetworkCollection } from "./networkCollectionStore.js";
import { getEntityBySnId } from "./networkIdentityService.js";
import { isValidSnId, snIdKind } from "./snId.js";
import { getTenantUser } from "../tenants/userService.js";
import { hasPermission } from "../auth/permissionsService.js";

const col = createNetworkCollection(NETWORK_COLLECTIONS.DELEGATIONS);

export const DELEGATION_ROLES = Object.freeze(["profile_delegate", "inbox_delegate"]);

export const DELEGATION_STATUS = Object.freeze({
    ACTIVE: "active",
    REVOKED: "revoked",
});

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

function nowIso() {
    return new Date().toISOString();
}

function normalizeRoles(roles) {
    const list = Array.isArray(roles) ? roles.map(String) : [];
    const out = [...new Set(list)].filter((r) => DELEGATION_ROLES.includes(r));
    if (!out.length) throw err(422, "DELEGATION_ROLES_INVALID", "At least one valid delegate role is required.");
    return out;
}

async function assertGrantAuthority(grantorUid, entity) {
    const uid = String(grantorUid || "").trim();
    if (!uid) throw err(401, "AUTH_REQUIRED", "Authentication required.");
    const kind = snIdKind(entity.snId);
    if (kind === "per") {
        if (entity.refs?.uid !== uid) {
            throw err(403, "DELEGATION_FORBIDDEN", "Only the account owner may grant delegates on this profile.");
        }
        return;
    }
    if (kind === "org") {
        const companyId = entity.refs?.companyId;
        if (!companyId) throw err(404, "ENTITY_NOT_FOUND", "Organisation entity missing company link.");
        const member = await getTenantUser(companyId, uid);
        if (!member || member.status === "removed") {
            throw err(403, "DELEGATION_FORBIDDEN", "You are not a member of this organisation.");
        }
        if (!hasPermission(member.role, "canManageNetwork")) {
            throw err(403, "DELEGATION_FORBIDDEN", "Manager or owner role required to grant delegates.");
        }
        return;
    }
    throw err(400, "DELEGATION_TARGET_INVALID", "Delegations apply to person or organisation profiles only.");
}

/**
 * @param {string} grantorUid
 * @param {{ targetSnId: string, granteeUid: string, roles: string[], note?: string }} input
 */
export async function createNetworkDelegation(grantorUid, input) {
    const targetSnId = String(input.targetSnId || "").trim();
    const granteeUid = String(input.granteeUid || "").trim();
    if (!isValidSnId(targetSnId)) throw err(400, "SN_ID_INVALID", "A valid target snId is required.");
    if (!granteeUid) throw err(400, "GRANTEE_UID_REQUIRED", "granteeUid is required.");
    if (granteeUid === grantorUid) {
        throw err(422, "DELEGATION_INVALID", "You cannot delegate to yourself.");
    }

    const entity = await getEntityBySnId(targetSnId);
    if (!entity) throw err(404, "ENTITY_NOT_FOUND", "Network profile not found.");
    await assertGrantAuthority(grantorUid, entity);

    const roles = normalizeRoles(input.roles);
    const at = nowIso();
    const row = {
        delegationId: `ndel_${randomUUID()}`,
        targetSnId,
        targetKind: snIdKind(targetSnId),
        granteeUid,
        grantedByUid: grantorUid,
        roles,
        status: DELEGATION_STATUS.ACTIVE,
        note: input.note ? String(input.note).trim().slice(0, 500) : null,
        createdAt: at,
        updatedAt: at,
        revokedAt: null,
        revokedByUid: null,
    };
    await col.put(row.delegationId, row, { merge: false });
    return row;
}

/**
 * @param {string} grantorUid
 * @param {string} delegationId
 */
export async function revokeNetworkDelegation(grantorUid, delegationId) {
    const id = String(delegationId || "").trim();
    const row = await col.get(id);
    if (!row || row.status !== DELEGATION_STATUS.ACTIVE) {
        throw err(404, "DELEGATION_NOT_FOUND", "Delegation not found.");
    }
    const entity = await getEntityBySnId(row.targetSnId);
    if (!entity) throw err(404, "ENTITY_NOT_FOUND", "Network profile not found.");
    await assertGrantAuthority(grantorUid, entity);
    const next = {
        ...row,
        status: DELEGATION_STATUS.REVOKED,
        revokedAt: nowIso(),
        revokedByUid: grantorUid,
        updatedAt: nowIso(),
    };
    await col.put(id, next);
    return next;
}

/** @param {string} uid grantor */
export async function listDelegationsGrantedBy(uid) {
    const rows = await col.list({ where: [["grantedByUid", "==", uid], ["status", "==", DELEGATION_STATUS.ACTIVE]] });
    return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/** @param {string} uid grantee */
export async function listDelegationsGrantedTo(uid) {
    const rows = await col.list({ where: [["granteeUid", "==", uid], ["status", "==", DELEGATION_STATUS.ACTIVE]] });
    return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/**
 * @param {string} granteeUid
 * @param {string} targetSnId
 * @param {string} role
 */
export async function hasActiveDelegation(granteeUid, targetSnId, role) {
    const rows = await col.list({
        where: [
            ["granteeUid", "==", granteeUid],
            ["targetSnId", "==", targetSnId],
            ["status", "==", DELEGATION_STATUS.ACTIVE],
        ],
        limit: 20,
    });
    return rows.some((r) => Array.isArray(r.roles) && r.roles.includes(role));
}

/**
 * Profiles this account may operate (owned person + delegations).
 * @param {string} uid
 */
export async function listAccountNetworkProfiles(uid) {
    const { ensurePersonNetworkProfile } = await import("./networkPersonProfileService.js");
    const pack = await ensurePersonNetworkProfile(uid);
    const grantedTo = await listDelegationsGrantedTo(uid);
    const targets = [];
    targets.push({
        relationship: "owner",
        kind: "person",
        snId: pack.entity.snId,
        handle: pack.entity.handle || null,
        displayName: pack.entity.displayName,
    });
    for (const d of grantedTo) {
        const ent = await getEntityBySnId(d.targetSnId);
        if (!ent) continue;
        targets.push({
            relationship: "delegate",
            delegationId: d.delegationId,
            roles: d.roles,
            kind: ent.entityKind || (snIdKind(ent.snId) === "org" ? "org" : "person"),
            snId: ent.snId,
            handle: ent.handle || null,
            displayName: ent.displayName,
        });
    }
    return { profiles: targets };
}

export function clearNetworkDelegationsForTests() {
    col.clearMemory();
}