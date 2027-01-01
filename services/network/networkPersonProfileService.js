/**
 * SN-02 — Individual network identity: person entity + profile extension + public handle.
 */
import { NETWORK_COLLECTIONS } from "../database/schema.js";
import { createNetworkCollection } from "./networkCollectionStore.js";
import {
    claimNetworkHandleRef,
    ensurePersonEntity,
    getEntityBySnId,
    getSnIdByNetworkHandle,
    NETWORK_ENTITY_STATUSES,
    patchPersonEntity,
    releaseNetworkHandleRef,
} from "./networkIdentityService.js";
import { snIdKind } from "./snId.js";
import { getConsumerProfile } from "../users/consumerProfileService.js";
import { isFollowingConsumer } from "../users/consumerFollowService.js";

const profileCol = createNetworkCollection(NETWORK_COLLECTIONS.PERSON_PROFILES);

export const VISIBILITY_LEVELS = Object.freeze(["public", "followers", "connections", "private"]);

const RESERVED_HANDLES = new Set([
    "admin",
    "api",
    "discover",
    "help",
    "me",
    "network",
    "null",
    "root",
    "sarah",
    "status",
    "support",
    "www",
    "ziricai",
]);

const DEFAULT_VISIBILITY = Object.freeze({
    displayName: "public",
    headline: "public",
    bio: "public",
    location: "connections",
    photo: "public",
});

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

function nowIso() {
    return new Date().toISOString();
}

/** @param {string} raw */
export function normalizeNetworkHandle(raw) {
    const v = String(raw || "")
        .trim()
        .replace(/^@+/, "")
        .toLowerCase();
    return v;
}

/** @param {string} handle */
export function validateNetworkHandle(handle) {
    const h = normalizeNetworkHandle(handle);
    if (h.length < 3 || h.length > 30) {
        throw err(422, "HANDLE_INVALID", "Handle must be 3–30 characters.");
    }
    if (!/^[a-z0-9_]+$/.test(h)) {
        throw err(422, "HANDLE_INVALID", "Handle may only contain letters, numbers, and underscores.");
    }
    if (RESERVED_HANDLES.has(h)) {
        throw err(422, "HANDLE_RESERVED", "This handle is reserved.");
    }
    return h;
}

function defaultProfileDoc(uid, snId) {
    const ts = nowIso();
    return {
        uid,
        snId,
        visibilityDefaults: { ...DEFAULT_VISIBILITY },
        headline: null,
        bio: null,
        schemaVersion: 1,
        createdAt: ts,
        updatedAt: ts,
    };
}

async function loadProfileDoc(uid) {
    return profileCol.get(uid);
}

function displayNameFromConsumer(consumer) {
    if (!consumer) return "Member";
    return (
        String(consumer.preferredName || consumer.firstName || consumer.fullName || "Member").trim() || "Member"
    );
}

/**
 * Ensure person entity + profile extension exist for this consumer.
 * @param {string} uid
 */
export async function ensurePersonNetworkProfile(uid) {
    const consumer = await getConsumerProfile(uid);
    const displayName = displayNameFromConsumer(consumer);
    const entity = await ensurePersonEntity(uid, { displayName });
    let profile = await loadProfileDoc(uid);
    if (!profile) {
        profile = defaultProfileDoc(uid, entity.snId);
        await profileCol.put(uid, profile, { merge: false });
    } else if (profile.snId !== entity.snId) {
        profile = { ...profile, snId: entity.snId, updatedAt: nowIso() };
        await profileCol.put(uid, profile);
    }
    return { entity, profile, consumer };
}

function visLevel(profile, field) {
    const defs = profile?.visibilityDefaults && typeof profile.visibilityDefaults === "object" ? profile.visibilityDefaults : {};
    const level = defs[field] || DEFAULT_VISIBILITY[field] || "public";
    return VISIBILITY_LEVELS.includes(level) ? level : "public";
}

/**
 * @param {string} level
 * @param {{ ownerUid: string, viewerUid?: string|null, viewerFollows?: boolean, mutualFollow?: boolean }} ctx
 */
function canSeeField(level, ctx) {
    if (level === "public") return true;
    if (!ctx.viewerUid) return false;
    if (ctx.viewerUid === ctx.ownerUid) return true;
    if (level === "private") return false;
    if (level === "followers") return Boolean(ctx.viewerFollows);
    if (level === "connections") return Boolean(ctx.mutualFollow);
    return false;
}

/**
 * @param {string} uid owner
 * @param {object} patch
 */
export async function patchPersonNetworkProfile(uid, patch = {}) {
    const { entity, profile, consumer } = await ensurePersonNetworkProfile(uid);
    const next = { ...profile, updatedAt: nowIso() };
    const entityPatch = {};

    if (patch.headline !== undefined) {
        const h = patch.headline === null ? null : String(patch.headline || "").trim().slice(0, 120) || null;
        next.headline = h;
    }
    if (patch.bio !== undefined) {
        const b = patch.bio === null ? null : String(patch.bio || "").trim().slice(0, 2000) || null;
        next.bio = b;
    }
    if (patch.visibilityDefaults && typeof patch.visibilityDefaults === "object") {
        const merged = { ...next.visibilityDefaults };
        for (const [k, v] of Object.entries(patch.visibilityDefaults)) {
            if (!Object.keys(DEFAULT_VISIBILITY).includes(k)) continue;
            if (!VISIBILITY_LEVELS.includes(v)) {
                throw err(422, "VISIBILITY_INVALID", `Invalid visibility for ${k}.`);
            }
            merged[k] = v;
        }
        next.visibilityDefaults = merged;
    }
    if (patch.displayName !== undefined) {
        const dn = String(patch.displayName || "").trim().slice(0, 80);
        if (dn) entityPatch.displayName = dn;
    }

    await profileCol.put(uid, next);
    let nextEntity = entity;
    if (Object.keys(entityPatch).length) {
        nextEntity = await ensurePersonEntity(uid, entityPatch);
    }
    return { entity: nextEntity, profile: next, consumer };
}

/**
 * Claim or change the account's unique @handle.
 * @param {string} uid
 * @param {string} handle
 */
export async function claimPersonNetworkHandle(uid, handle) {
    const normalized = validateNetworkHandle(handle);
    const { entity, profile } = await ensurePersonNetworkProfile(uid);
    if (entity.handle === normalized) {
        return { entity, profile, handle: normalized };
    }

    const takenBy = await claimNetworkHandleRef(normalized, entity.snId);
    if (takenBy && takenBy !== entity.snId) {
        throw err(409, "HANDLE_TAKEN", "This handle is already in use.");
    }

    const prev = entity.handle ? normalizeNetworkHandle(entity.handle) : null;
    if (prev && prev !== normalized) await releaseNetworkHandleRef(prev, entity.snId);

    const nextStatus =
        entity.status === NETWORK_ENTITY_STATUSES.SUSPENDED
            ? NETWORK_ENTITY_STATUSES.SUSPENDED
            : NETWORK_ENTITY_STATUSES.LISTED;
    const withHandle = await patchPersonEntity(uid, { handle: normalized, status: nextStatus });

    return { entity: withHandle, profile, handle: normalized };
}

/** Owner or self view of network person profile. */
export function toPersonProfileResponse({ entity, profile, consumer }) {
    return {
        kind: "person",
        snId: entity.snId,
        uid: entity.refs?.uid,
        handle: entity.handle || null,
        status: entity.status,
        displayName: entity.displayName,
        headline: profile.headline,
        bio: profile.bio,
        visibilityDefaults: profile.visibilityDefaults,
        verification: entity.verification,
        registration: consumer
            ? {
                  country: consumer.country || null,
                  city: consumer.city || null,
                  preferredName: consumer.preferredName || null,
              }
            : null,
        updatedAt: profile.updatedAt,
    };
}

async function viewerRelationship(ownerUid, viewerUid) {
    if (!viewerUid || viewerUid === ownerUid) {
        return { viewerFollows: false, mutualFollow: viewerUid === ownerUid };
    }
    const viewerFollows = await isFollowingConsumer(viewerUid, ownerUid);
    const ownerFollowsViewer = await isFollowingConsumer(ownerUid, viewerUid);
    return { viewerFollows, mutualFollow: viewerFollows && ownerFollowsViewer };
}

/**
 * Public person card by @handle (visibility-filtered).
 * @param {string} handle
 * @param {{ viewerUid?: string|null }} [opts]
 */
export async function getPublicPersonByHandle(handle, { viewerUid = null } = {}) {
    const normalized = validateNetworkHandle(handle);
    const snId = await getSnIdByNetworkHandle(normalized);
    if (!snId) throw err(404, "PERSON_NOT_FOUND", "No profile for this handle.");
    const entity = await getEntityBySnId(snId);
    if (
        !entity ||
        snIdKind(entity.snId) !== "per" ||
        entity.handle !== normalized ||
        entity.status === NETWORK_ENTITY_STATUSES.SUSPENDED
    ) {
        throw err(404, "PERSON_NOT_FOUND", "No profile for this handle.");
    }
    const ownerUid = entity.refs?.uid;
    const profile = await loadProfileDoc(ownerUid);
    if (!profile) throw err(404, "PERSON_NOT_FOUND", "No profile for this handle.");
    const consumer = await getConsumerProfile(ownerUid);
    const rel = await viewerRelationship(ownerUid, viewerUid);
    const ctx = { ownerUid, viewerUid, ...rel };
    const out = {
        kind: "person",
        snId: entity.snId,
        handle: normalized,
        verification: entity.verification,
    };
    if (canSeeField(visLevel(profile, "displayName"), ctx)) out.displayName = entity.displayName;
    if (canSeeField(visLevel(profile, "headline"), ctx)) out.headline = profile.headline;
    if (canSeeField(visLevel(profile, "bio"), ctx)) out.bio = profile.bio;
    if (canSeeField(visLevel(profile, "location"), ctx) && consumer) {
        out.location = { city: consumer.city || null, country: consumer.country || null };
    }
    out.viewerFollows = rel.viewerFollows;
    return out;
}

/**
 * All network profiles this account owns (person) — org admin list comes via delegations in SN-02.
 * @param {string} uid
 */
export async function listOwnedPersonProfile(uid) {
    const pack = await ensurePersonNetworkProfile(uid);
    return toPersonProfileResponse(pack);
}

export function clearPersonProfilesForTests() {
    profileCol.clearMemory();
}