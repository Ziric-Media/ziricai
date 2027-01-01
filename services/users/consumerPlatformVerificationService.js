/**
 * Mission Control — blue-badge verification for Sarah App consumers.
 */
import { getConsumerProfile, patchConsumerProfileFields } from "./consumerProfileService.js";
import { recordPlatformAdminAudit } from "../platformGovernance/platformAdminAuditService.js";

/**
 * @param {string} uid
 * @param {{ verified: boolean, actorUid: string, note?: string }} input
 */
export async function setConsumerPlatformVerified(uid, { verified, actorUid, note = "" } = {}) {
    const id = String(uid || "").trim();
    if (!id) {
        throw Object.assign(new Error("uid required"), { status: 400, code: "UID_REQUIRED" });
    }
    const current = await getConsumerProfile(id);
    if (!current) {
        throw Object.assign(new Error("Consumer not found"), { status: 404, code: "CONSUMER_NOT_FOUND" });
    }
    const nextVerified = Boolean(verified);
    const patch = {
        platformVerified: nextVerified,
        platformVerifiedAt: nextVerified ? new Date().toISOString() : null,
        platformVerifiedBy: nextVerified ? String(actorUid || "platform").trim() : null,
        platformVerifiedNote: note ? String(note).trim().slice(0, 500) : null,
    };

    const profile = await patchConsumerProfileFields(id, patch);

    await recordPlatformAdminAudit({
        action: nextVerified ? "consumer.verify" : "consumer.unverify",
        actorUid: String(actorUid || "platform"),
        targetType: "consumer",
        targetId: id,
        meta: { verified: nextVerified, note: patch.platformVerifiedNote },
    });

    return profile;
}