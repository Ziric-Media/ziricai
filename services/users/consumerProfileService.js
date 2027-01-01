/**
 * Sarah App (U1) — consumer profile at userProfiles/{uid}.
 */
import { isActiveStorageMemory } from "../storage/storageAdapter.js";
import { getUserProfile } from "../auth/authService.js";
import {
    getDoc,
    setDoc,
    globalUserRef,
    userProfileRef,
    userPreferencesRef,
    serverTimestamp,
} from "../database/firestoreClient.js";
import { ROOT } from "../database/schema.js";
import {
    validateConsumerRegistrationPatch,
    consumerRegistrationStrictComplete,
} from "./consumerRegistrationValidation.js";

const memoryConsumerProfiles = new Map();
const memoryConsumerPreferences = new Map();

export const CONSUMER_ACCOUNT_KIND = "consumer";

/**
 * @param {object|null|undefined} profile
 */
export function consumerRegistrationComplete(profile) {
    if (!profile) return false;
    if (profile.onboardingCompletedAt) {
        const legacy = ["firstName", "lastName", "city", "country"].every((key) =>
            String(profile[key] || "").trim()
        );
        if (legacy) return true;
    }
    return consumerRegistrationStrictComplete(profile);
}

function normalizeKinds(profile) {
    const raw = profile?.accountKinds;
    if (Array.isArray(raw)) return raw.map(String);
    return [];
}

/**
 * Consumer access requires a userProfiles doc — accountKinds alone is never sufficient.
 * @param {string} uid
 */
export async function getConsumerProfile(uid) {
    if (!uid) return null;
    if (isActiveStorageMemory()) {
        return memoryConsumerProfiles.get(uid) || null;
    }
    try {
        const snap = await getDoc(userProfileRef(uid));
        if (!snap.exists()) return null;
        return { uid, ...snap.data() };
    } catch (err) {
        console.warn("[consumerProfile] getConsumerProfile failed:", err.message);
        return null;
    }
}

export async function getConsumerPreferences(uid) {
    if (!uid) return null;
    if (isActiveStorageMemory()) {
        return memoryConsumerPreferences.get(uid) || { uid, locale: "en-ZA", notifyFollowedCompanies: true };
    }
    try {
        const snap = await getDoc(userPreferencesRef(uid));
        if (!snap.exists()) return { uid, locale: "en-ZA", notifyFollowedCompanies: true };
        return { uid, ...snap.data() };
    } catch (err) {
        console.warn("[consumerProfile] getConsumerPreferences failed:", err.message);
        return { uid, locale: "en-ZA", notifyFollowedCompanies: true };
    }
}

/**
 * Ensure users/{uid} exists with accountKinds including consumer (eligibility flag only).
 */
async function ensureGlobalUserConsumerFlags(uid, { email, fullName } = {}) {
    if (isActiveStorageMemory()) {
        return;
    }
    const existing = await getUserProfile(uid);
    const kinds = new Set(normalizeKinds(existing));
    kinds.add(CONSUMER_ACCOUNT_KIND);
    await setDoc(
        globalUserRef(uid),
        {
            uid,
            email: email || existing?.email || null,
            fullName: fullName || existing?.fullName || null,
            accountKinds: [...kinds],
            updatedAt: serverTimestamp(),
            ...(existing ? {} : { createdAt: serverTimestamp(), status: "active" }),
        },
        { merge: true }
    );
}

/**
 * Create or return existing Sarah App consumer profile (idempotent bootstrap).
 * @param {string} uid
 * @param {{ email?: string, firstName?: string, lastName?: string, preferredName?: string, fullName?: string, popiaConsentVersion?: string }} input
 */
export async function bootstrapConsumerProfile(uid, input = {}) {
    if (!uid) {
        throw Object.assign(new Error("uid required"), { status: 400, code: "UID_REQUIRED" });
    }

    const existing = await getConsumerProfile(uid);
    if (existing) {
        return { created: false, profile: existing };
    }

    const firstName = String(input.firstName || input.preferredName || "").trim();
    const preferredName = String(input.preferredName || firstName || "").trim();
    const city = input.city ? String(input.city).trim() : null;
    const country = input.country ? String(input.country).trim() : null;
    const email = input.email ? String(input.email).trim() : null;
    const fullName =
        String(input.fullName || "").trim() ||
        [input.firstName, input.lastName].filter(Boolean).join(" ").trim() ||
        preferredName ||
        null;

    const profile = {
        uid,
        email,
        firstName: firstName || null,
        lastName: input.lastName ? String(input.lastName).trim() : null,
        preferredName: preferredName || null,
        fullName,
        onboardingCompletedAt: null,
        popiaConsentVersion: input.popiaConsentVersion ? String(input.popiaConsentVersion) : null,
        city,
        country,
        createdAt: Date.now(),
        updatedAt: Date.now(),
    };

    if (isActiveStorageMemory()) {
        memoryConsumerProfiles.set(uid, profile);
        memoryConsumerPreferences.set(uid, {
            uid,
            locale: "en-ZA",
            notifyFollowedCompanies: true,
            allowPersonalSarahReadChats: false,
        });
        return { created: true, profile };
    }

    await setDoc(userProfileRef(uid), {
        ...profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    await setDoc(
        userPreferencesRef(uid),
        {
            uid,
            locale: "en-ZA",
            notifyFollowedCompanies: true,
            allowPersonalSarahReadChats: false,
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );

    await ensureGlobalUserConsumerFlags(uid, { email, fullName });

    return { created: true, profile: await getConsumerProfile(uid) };
}

const PROFILE_PATCH_KEYS = new Set([
    "firstName",
    "lastName",
    "preferredName",
    "fullName",
    "locale",
    "onboardingCompletedAt",
    "city",
    "country",
    "countryCode",
    "region",
    "regionCode",
    "phone",
]);

/**
 * @param {string} uid
 * @param {Record<string, unknown>} patch
 */
/**
 * MC safety enforcement — merge platformSafety on consumer profile.
 * @param {string} uid
 * @param {object} safetyPatch
 */
export async function patchConsumerPlatformSafety(uid, safetyPatch = {}) {
    if (!uid) return null;
    const current = (await getConsumerProfile(uid)) || { uid };
    const platformSafety = { ...(current.platformSafety || {}), ...safetyPatch };
    return patchConsumerProfileFields(uid, { platformSafety });
}

/**
 * MC-only fields (not writable via consumer PATCH).
 * @param {string} uid
 * @param {Record<string, unknown>} fields
 */
export async function patchConsumerProfileFields(uid, fields = {}) {
    if (!uid) return null;
    const current = await getConsumerProfile(uid);
    if (!current) {
        throw Object.assign(new Error("Consumer profile not found"), { status: 404, code: "CONSUMER_PROFILE_NOT_FOUND" });
    }
    const updates = { ...fields };
    if (isActiveStorageMemory()) {
        const next = { ...current, ...updates, updatedAt: Date.now() };
        memoryConsumerProfiles.set(uid, next);
        return next;
    }
    await setDoc(userProfileRef(uid), { ...updates, updatedAt: serverTimestamp() }, { merge: true });
    return getConsumerProfile(uid);
}

export async function updateConsumerProfile(uid, patch = {}) {
    const current = await getConsumerProfile(uid);
    if (!current) {
        throw Object.assign(new Error("Consumer profile not found"), { status: 404, code: "CONSUMER_PROFILE_NOT_FOUND" });
    }

    const updates = {};
    for (const [key, value] of Object.entries(patch)) {
        if (PROFILE_PATCH_KEYS.has(key) || PROFILE_PATCH_KEYS_EXTRA.has(key)) updates[key] = value;
    }
    const onboardingIntent = Boolean(patch.onboardingCompletedAt);
    if (onboardingIntent) {
        const validated = validateConsumerRegistrationPatch({ ...current, ...updates, ...patch });
        if (!validated.ok) {
            throw Object.assign(new Error(validated.error || "Invalid registration details"), {
                status: 400,
                code: "REGISTRATION_INVALID",
            });
        }
        const {
            ok: _ok,
            error: _err,
            ...fields
        } = validated;
        Object.assign(updates, fields);
    }
    if (updates.firstName && !updates.preferredName && !patch.preferredName) {
        updates.preferredName = updates.firstName;
    }
    if (patch.locale && !isActiveStorageMemory()) {
        await setDoc(userPreferencesRef(uid), { locale: patch.locale, updatedAt: serverTimestamp() }, { merge: true });
    }

    if (isActiveStorageMemory()) {
        const next = { ...current, ...updates, updatedAt: Date.now() };
        memoryConsumerProfiles.set(uid, next);
        return next;
    }

    await setDoc(userProfileRef(uid), { ...updates, updatedAt: serverTimestamp() }, { merge: true });
    return getConsumerProfile(uid);
}

const PROFILE_PATCH_KEYS_EXTRA = new Set(["countryDetectedAt", "countrySource"]);

/**
 * Denormalized Sarah commercial snapshot (recovery hint — authoritative source is networkConsumerSubscriptions).
 * @param {string} uid
 * @param {{ sarahSkuId?: string, planStatus?: string, paymentReference?: string|null, grantedBy?: string|null }} commercial
 */
export async function patchConsumerProfileCommercial(uid, commercial = {}) {
    if (!uid) return null;
    const sku = commercial.sarahSkuId ? String(commercial.sarahSkuId).trim() : "";
    const payload = {
        commercial: {
            sarahSkuId: sku || null,
            planStatus: commercial.planStatus ? String(commercial.planStatus) : null,
            paymentReference: commercial.paymentReference || null,
            grantedBy: commercial.grantedBy || null,
            subscriptionUpdatedAt: new Date().toISOString(),
        },
    };
    if (isActiveStorageMemory()) {
        const current = memoryConsumerProfiles.get(uid) || { uid };
        const next = { ...current, ...payload, updatedAt: Date.now() };
        memoryConsumerProfiles.set(uid, next);
        return next;
    }
    await setDoc(userProfileRef(uid), { ...payload, updatedAt: serverTimestamp() }, { merge: true });
    return getConsumerProfile(uid);
}

export function consumerCollectionPathsForDocs() {
    return {
        userProfiles: `${ROOT.USER_PROFILES}/{uid}`,
        userPreferences: `${ROOT.USER_PREFERENCES}/{uid}`,
    };
}

/**
 * @param {object|null|undefined} profile
 * @param {string} [field]
 * @returns {number|null}
 */
export function profileTimestampMs(profile, field = "updatedAt") {
    const raw = profile?.[field];
    if (raw == null) return null;
    if (typeof raw === "number" && Number.isFinite(raw)) return raw;
    if (typeof raw?.toDate === "function") return raw.toDate().getTime();
    if (typeof raw?._seconds === "number") {
        return raw._seconds * 1000 + (raw._nanoseconds || 0) / 1e6;
    }
    const ms = Date.parse(String(raw));
    return Number.isFinite(ms) ? ms : null;
}

/**
 * MC platform read — scan userProfiles (capped).
 * @param {{ limit?: number }} [opts]
 */
export async function listConsumerProfilesForPlatform({ limit: capArg = 500 } = {}) {
    const cap = Math.min(Math.max(Number(capArg) || 500, 1), 5000);
    if (isActiveStorageMemory()) {
        return [...memoryConsumerProfiles.values()].slice(0, cap);
    }
    const { getAdminFirestore } = await import("../database/firestoreAdmin.js");
    const db = getAdminFirestore();
    if (!db) return [];
    const snap = await db.collection(ROOT.USER_PROFILES).limit(cap).get();
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
}

/** Tests / memory mode only. */
export function clearConsumerProfilesForPlatformTests() {
    memoryConsumerProfiles.clear();
    memoryConsumerPreferences.clear();
}
