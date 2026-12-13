/**
 * SEED-02 — Mission Control publishing on behalf of Status seed accounts.
 */
import { recordPlatformAdminAudit } from "./platformAdminAuditService.js";
import { assertStatusSeedActive, getStatusSeedAccount } from "./statusSeedAccountService.js";
import {
    createGovernanceConsumerStatusPost,
    deleteGovernanceConsumerStatusPost,
    findConsumerPostBySeedLibraryKey,
    listConsumerStatusPostsForGovernance,
    promoteGovernanceDraftOrSchedule,
    updateGovernanceConsumerStatusPost,
} from "../network/networkConsumerStatusPostService.js";
import { createChatMediaUpload, completeChatMediaUpload } from "../users/chatMediaService.js";

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

export async function listSeedAccountPosts(uid, opts = {}) {
    await getStatusSeedAccount(uid);
    return listConsumerStatusPostsForGovernance(uid, opts);
}

export async function publishSeedStatusPost(uid, operatorUid, body = {}) {
    const seed = await assertStatusSeedActive(uid);
    const libraryKey = body?.seedLibraryKey ? String(body.seedLibraryKey).trim() : "";
    if (libraryKey) {
        const existing = await findConsumerPostBySeedLibraryKey(uid, libraryKey);
        if (existing) return existing;
    }
    const mode = String(body?.publish || "now").toLowerCase();
    const post = await createGovernanceConsumerStatusPost(uid, {
        body: body.body,
        imageUrl: body.imageUrl,
        videoUrl: body.videoUrl,
        contentKind: body.contentKind,
        scheduledAt: body.scheduledAt,
        publish: mode === "draft" ? "draft" : mode === "schedule" ? "schedule" : "now",
        operatorUid,
        editorialDisclosure: seed.editorialDisclosure,
        seedLibraryKey: libraryKey || null,
    });
    await recordPlatformAdminAudit({
        action: mode === "draft" ? "status_seed.post_create" : "status_seed.post_publish",
        actorUid: operatorUid,
        targetType: "consumerStatusPost",
        targetId: post.postId,
        meta: { seedUid: uid, status: post.status },
    });
    return post;
}

export async function patchSeedStatusPost(uid, postId, operatorUid, body = {}) {
    await assertStatusSeedActive(uid);
    const post = await updateGovernanceConsumerStatusPost(uid, postId, body);
    await recordPlatformAdminAudit({
        action: "status_seed.post_create",
        actorUid: operatorUid,
        targetType: "consumerStatusPost",
        targetId: postId,
        note: "update",
    });
    return post;
}

export async function publishSeedStatusPostNow(uid, postId, operatorUid) {
    await assertStatusSeedActive(uid);
    const post = await promoteGovernanceDraftOrSchedule(uid, postId, operatorUid);
    await recordPlatformAdminAudit({
        action: "status_seed.post_publish",
        actorUid: operatorUid,
        targetType: "consumerStatusPost",
        targetId: postId,
    });
    return post;
}

export async function removeSeedStatusPost(uid, postId, operatorUid) {
    await assertStatusSeedActive(uid);
    const result = await deleteGovernanceConsumerStatusPost(uid, postId);
    await recordPlatformAdminAudit({
        action: "status_seed.post_delete",
        actorUid: operatorUid,
        targetType: "consumerStatusPost",
        targetId: postId,
    });
    return result;
}

export function initSeedStatusMediaUpload(uid, input = {}) {
    return createChatMediaUpload(uid, input);
}

export async function completeSeedStatusMediaUpload(uid, uploadId, token, buffer) {
    const { personIdFromUserId } = await import("../users/identityContracts.js");
    const personId = personIdFromUserId(uid);
    return completeChatMediaUpload(uploadId, personId, token, buffer);
}

/** One-step post attachment (image or video) for Mission Control. */
export async function uploadSeedStatusPostMedia(uid, buffer, { mimeType, fileName } = {}) {
    const account = await getStatusSeedAccount(uid);
    if (!account) {
        throw Object.assign(new Error("Seed account not found"), { status: 404, code: "SEED_NOT_FOUND" });
    }
    const type = String(mimeType || "application/octet-stream");
    const init = createChatMediaUpload(uid, {
        mimeType: type,
        byteLength: buffer?.length || 0,
        fileName: fileName || "upload",
    });
    const { personIdFromUserId } = await import("../users/identityContracts.js");
    const personId = personIdFromUserId(uid);
    return completeChatMediaUpload(init.uploadId, personId, init.token, buffer);
}