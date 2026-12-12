/**
 * Public Sarah App consumer profile (no private fields).
 */
import { getUserProfile } from "../auth/authService.js";
import { getConsumerProfile } from "./consumerProfileService.js";
import { listConsumerPostsByAuthor, publicizeConsumerPost } from "../network/networkConsumerStatusPostService.js";
import {
    countConsumerFollowers,
    countConsumerFollowing,
    isFollowingConsumer,
} from "./consumerFollowService.js";

/**
 * @param {string} uid
 * @param {{ viewerUid?: string|null }} [opts]
 */
export async function getPublicConsumerProfile(uid, { viewerUid = null } = {}) {
    const id = String(uid || "").trim();
    if (!id) {
        throw Object.assign(new Error("uid required"), { status: 400, code: "UID_REQUIRED" });
    }
    const [consumer, global] = await Promise.all([getConsumerProfile(id), getUserProfile(id)]);
    if (!consumer) {
        throw Object.assign(new Error("Profile not found"), { status: 404, code: "PROFILE_NOT_FOUND" });
    }
    const displayName =
        String(consumer.preferredName || consumer.firstName || consumer.fullName || "Member").trim() || "Member";
    const posts = await listConsumerPostsByAuthor(id, { limit: 50 });
    const publicPosts = [];
    for (const p of posts) {
        publicPosts.push(await publicizeConsumerPost(p));
    }
    const [followerCount, followingCount] = await Promise.all([
        countConsumerFollowers(id),
        countConsumerFollowing(id),
    ]);
    let viewerFollows = false;
    if (viewerUid && String(viewerUid) !== id) {
        viewerFollows = await isFollowingConsumer(String(viewerUid), id);
    }
    return {
        uid: id,
        displayName,
        country: consumer.country || null,
        city: consumer.city || null,
        platformVerified: Boolean(consumer.platformVerified),
        photoURL: global?.photoURL ? String(global.photoURL) : null,
        coverURL: consumer.coverURL || global?.coverURL ? String(consumer.coverURL || global.coverURL) : null,
        followerCount,
        followingCount,
        viewerFollows,
        posts: publicPosts,
    };
}