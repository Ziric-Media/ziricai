/**
 * SEED — Mission Control avatar/cover for seeded consumer accounts.
 */
import { getStatusSeedAccount } from "./statusSeedAccountService.js";
import { getConsumerProfile } from "../users/consumerProfileService.js";
import { getGlobalUserVisualFields, resolveConsumerPhotoUrlForUid } from "../users/consumerAvatarService.js";
import { ensurePersonNetworkProfile } from "../network/networkPersonProfileService.js";
import {
    uploadProfilePhotoForUser,
    uploadProfileCoverForUser,
} from "../users/profilePhotoService.js";
import { recordPlatformAdminAudit } from "./platformAdminAuditService.js";

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

async function requireSeedUid(uid) {
    const id = String(uid || "").trim();
    const account = await getStatusSeedAccount(id);
    if (!account) throw err(404, "SEED_NOT_FOUND", "Seed account not found.");
    return account;
}

export async function getStatusSeedStudioCard(uid) {
    const account = await requireSeedUid(uid);
    const [consumer, visual, photoURL] = await Promise.all([
        getConsumerProfile(uid),
        getGlobalUserVisualFields(uid),
        resolveConsumerPhotoUrlForUid(uid),
    ]);
    let network = null;
    try {
        const { entity, profile } = await ensurePersonNetworkProfile(uid);
        network = {
            handle: entity?.handle || null,
            headline: profile?.headline || null,
            bio: profile?.bio || null,
        };
    } catch {
        network = null;
    }
    return {
        account,
        consumer: consumer
            ? {
                  preferredName: consumer.preferredName,
                  city: consumer.city,
                  country: consumer.country,
              }
            : null,
        visuals: {
            photoURL: photoURL || visual?.photoURL || null,
            coverURL: visual?.coverURL || consumer?.coverURL || null,
        },
        network,
    };
}

export async function uploadStatusSeedAvatar(uid, buffer, contentType, operatorUid) {
    await requireSeedUid(uid);
    const profile = await uploadProfilePhotoForUser(uid, buffer, contentType);
    await recordPlatformAdminAudit({
        action: "status_seed.media_upload",
        actorUid: operatorUid,
        targetType: "statusSeedAccount",
        targetId: uid,
        note: "avatar",
    });
    return profile;
}

export async function uploadStatusSeedCover(uid, buffer, contentType, operatorUid) {
    await requireSeedUid(uid);
    const profile = await uploadProfileCoverForUser(uid, buffer, contentType);
    await recordPlatformAdminAudit({
        action: "status_seed.media_upload",
        actorUid: operatorUid,
        targetType: "statusSeedAccount",
        targetId: uid,
        note: "cover",
    });
    return profile;
}