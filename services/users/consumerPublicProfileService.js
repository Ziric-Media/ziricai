/**
 * Public Sarah App consumer profile (no private fields).
 */
import { getConsumerProfile } from "./consumerProfileService.js";
import { getGlobalUserVisualFields, resolveConsumerPhotoUrlForUid } from "./consumerAvatarService.js";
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
    const [consumer, visual, photoURL] = await Promise.all([
        getConsumerProfile(id),
        getGlobalUserVisualFields(id),
        resolveConsumerPhotoUrlForUid(id),
    ]);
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
    const editorialDisclosure =
        consumer.editorialSeed?.isEditorialAccount
            ? {
                  isEditorialAccount: true,
                  label: consumer.editorialSeed.publicLabel || "Starter community profile",
                  managedBy: "ZiricAI",
              }
            : null;
    return {
        uid: id,
        displayName,
        country: consumer.country || null,
        city: consumer.city || null,
        platformVerified: Boolean(consumer.platformVerified),
        editorialDisclosure,
        photoURL: photoURL
            ? String(photoURL)
            : (() => {
                  const fromPost = publicPosts.find((p) => p?.imageUrl)?.imageUrl;
                  return fromPost ? String(fromPost) : null;
              })(),
        coverURL: consumer.coverURL || visual?.coverURL ? String(consumer.coverURL || visual.coverURL) : null,
        followerCount,
        followingCount,
        viewerFollows,
        posts: publicPosts,
    };
}