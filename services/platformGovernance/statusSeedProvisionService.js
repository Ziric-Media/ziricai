/**
 * SEED-02 — Provision real Sarah consumer accounts for Status starter community.
 */
import admin from "firebase-admin";
import { getConfiguredStorageBackend } from "../storage/storageAdapter.js";
import { hasAdminCredentials } from "../database/firestoreAdmin.js";
import {
    bootstrapConsumerProfile,
    getConsumerProfile,
    patchConsumerProfileFields,
    updateConsumerProfile,
} from "../users/consumerProfileService.js";
import {
    claimPersonNetworkHandle,
    patchPersonNetworkProfile,
} from "../network/networkPersonProfileService.js";
import { recordPlatformAdminAudit } from "./platformAdminAuditService.js";
import {
    defaultEditorialDisclosure,
    findStatusSeedBySlug,
    getStatusSeedAccount,
    patchStatusSeedAccount,
    putStatusSeedAccount,
} from "./statusSeedAccountService.js";

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

function memorySeedUid(slug) {
    const s = String(slug || "seed")
        .replace(/[^a-z0-9-]/gi, "-")
        .slice(0, 40);
    return `seed-mem-${s}`;
}

async function ensureAuthUser(email, password, displayName) {
    const mail = String(email || "").trim().toLowerCase();
    if (!mail) throw err(400, "EMAIL_REQUIRED", "email required");
    if (!hasAdminCredentials()) {
        throw err(
            503,
            "FIREBASE_ADMIN_REQUIRED",
            "Firebase Admin credentials required to create Auth users (use memory test mode or configure Admin SDK)."
        );
    }
    const pwd = String(password || process.env.STATUS_SEED_DEFAULT_PASSWORD || "").trim();
    try {
        const existing = await admin.auth().getUserByEmail(mail);
        if (pwd) await admin.auth().updateUser(existing.uid, { displayName, ...(pwd ? { password: pwd } : {}) });
        return { uid: existing.uid, created: false };
    } catch (e) {
        if (e?.code !== "auth/user-not-found") throw e;
        if (!pwd) {
            throw err(400, "PASSWORD_REQUIRED", "Set STATUS_SEED_DEFAULT_PASSWORD to create new Auth users.");
        }
        const created = await admin.auth().createUser({
            email: mail,
            password: pwd,
            displayName,
            emailVerified: true,
        });
        return { uid: created.uid, created: true };
    }
}

async function applyConsumerOnboarding(uid, profilePatch = {}, displayName) {
    const preferredName = String(profilePatch.preferredName || displayName || profilePatch.firstName || "Member").trim();
    const bootstrap = await bootstrapConsumerProfile(uid, {
        email: profilePatch.email,
        firstName: profilePatch.firstName,
        lastName: profilePatch.lastName,
        preferredName,
        fullName: profilePatch.fullName || displayName,
        city: profilePatch.city,
        country: profilePatch.country,
    });
    const onboardingAt = new Date().toISOString();
    if (getConfiguredStorageBackend() === "memory") {
        await patchConsumerProfileFields(uid, {
            ...profilePatch,
            preferredName,
            fullName: profilePatch.fullName || displayName,
            onboardingCompletedAt: onboardingAt,
            popiaConsentVersion: profilePatch.popiaConsentVersion || "seed-v1",
        });
    } else {
        try {
            await updateConsumerProfile(uid, {
                ...profilePatch,
                preferredName,
                onboardingCompletedAt: onboardingAt,
                popiaConsentVersion: profilePatch.popiaConsentVersion || "seed-v1",
            });
        } catch {
            await patchConsumerProfileFields(uid, {
                ...profilePatch,
                preferredName,
                onboardingCompletedAt: onboardingAt,
                popiaConsentVersion: profilePatch.popiaConsentVersion || "seed-v1",
            });
        }
    }
    return bootstrap;
}

/**
 * @param {object} body
 * @param {string} operatorUid
 */
export async function provisionStatusSeedAccount(body, operatorUid) {
    const programmeId = String(body?.programmeId || "status_starter_v1").trim();
    const slug = String(body?.slug || "").trim().toLowerCase();
    const displayName = String(body?.displayName || "").trim();
    if (!slug) throw err(400, "SLUG_REQUIRED", "slug required");
    if (!displayName) throw err(400, "DISPLAY_NAME_REQUIRED", "displayName required");

    const existing = await findStatusSeedBySlug(programmeId, slug);
    if (existing) {
        return { created: false, account: existing, profile: await getConsumerProfile(existing.uid) };
    }

    const category = String(body?.category || "creator").trim();
    const email =
        String(body?.email || "").trim().toLowerCase() || `${slug}@seed.ziricai.com`;
    const disclosure = defaultEditorialDisclosure(body?.editorialDisclosure || {});

    let uid;
    let authCreated = false;
    if (getConfiguredStorageBackend() === "memory") {
        uid = body?.uid ? String(body.uid) : memorySeedUid(slug);
    } else {
        const auth = await ensureAuthUser(email, body?.password, displayName);
        uid = auth.uid;
        authCreated = auth.created;
    }

    await applyConsumerOnboarding(uid, { ...body?.profile, email }, displayName);

    await patchConsumerProfileFields(uid, {
        editorialSeed: {
            programmeId,
            slug,
            category,
            isEditorialAccount: true,
            publicLabel: disclosure.label,
        },
        preferredName: displayName,
    });

    if (body?.networkPerson && typeof body.networkPerson === "object") {
        await patchPersonNetworkProfile(uid, body.networkPerson);
    }

    if (body?.handle) {
        await claimPersonNetworkHandle(uid, body.handle);
    }

    const account = await putStatusSeedAccount(
        {
            uid,
            programmeId,
            slug,
            displayName,
            category,
            personaSummary: body?.personaSummary,
            editorialDisclosure: disclosure,
            state: "active",
        },
        operatorUid
    );

    await recordPlatformAdminAudit({
        action: "status_seed.provision",
        actorUid: operatorUid,
        targetType: "statusSeedAccount",
        targetId: uid,
        note: slug,
        meta: { programmeId, authCreated },
    });

    return {
        created: true,
        account,
        profile: await getConsumerProfile(uid),
    };
}

export async function pauseStatusSeedAccount(uid, operatorUid) {
    const row = await getStatusSeedAccount(uid);
    if (!row) throw err(404, "SEED_NOT_FOUND", "Seed account not found.");
    await patchConsumerProfileFields(uid, {
        platformSafety: {
            ...(await getConsumerProfile(uid))?.platformSafety,
            restrictions: ["status_publish"],
        },
    });
    const account = await patchStatusSeedAccount(uid, { state: "paused" });
    await recordPlatformAdminAudit({
        action: "status_seed.pause",
        actorUid: operatorUid,
        targetType: "statusSeedAccount",
        targetId: uid,
    });
    return account;
}

export async function activateStatusSeedAccount(uid, operatorUid) {
    const row = await getStatusSeedAccount(uid);
    if (!row) throw err(404, "SEED_NOT_FOUND", "Seed account not found.");
    const profile = await getConsumerProfile(uid);
    const restrictions = (profile?.platformSafety?.restrictions || []).filter((r) => r !== "status_publish");
    await patchConsumerProfileFields(uid, {
        platformSafety: { ...(profile?.platformSafety || {}), restrictions },
    });
    const account = await patchStatusSeedAccount(uid, { state: "active" });
    await recordPlatformAdminAudit({
        action: "status_seed.activate",
        actorUid: operatorUid,
        targetType: "statusSeedAccount",
        targetId: uid,
    });
    return account;
}