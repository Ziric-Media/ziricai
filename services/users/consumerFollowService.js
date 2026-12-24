/**
 * Consumer-to-consumer follows (Status Following tab).
 */
import { getConfiguredStorageBackend } from "../storage/storageAdapter.js";
import { getConsumerProfile } from "./consumerProfileService.js";
import { serverTimestamp } from "../database/firestoreClient.js";
import { ROOT } from "../database/schema.js";

const memoryFollows = new Set();

function followKey(followerUid, followingUid) {
    return `${followerUid}::${followingUid}`;
}

function followRef(followerUid, followingUid) {
    const id = `${followerUid}_${followingUid}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 180);
    return { collection: ROOT.CONSUMER_FOLLOWS, id };
}

/**
 * @param {string} followerUid
 * @param {string} followingUid
 */
export async function followConsumer(followerUid, followingUid) {
    const a = String(followerUid || "").trim();
    const b = String(followingUid || "").trim();
    if (!a || !b) {
        throw Object.assign(new Error("uid required"), { status: 400, code: "UID_REQUIRED" });
    }
    if (a === b) {
        throw Object.assign(new Error("Cannot follow yourself"), { status: 400, code: "SELF_FOLLOW" });
    }
    const target = await getConsumerProfile(b);
    if (!target) {
        throw Object.assign(new Error("User not found"), { status: 404, code: "USER_NOT_FOUND" });
    }
    if (getConfiguredStorageBackend() === "memory") {
        memoryFollows.add(followKey(a, b));
        return { followerUid: a, followingUid: b, following: true };
    }
    const { getAdminFirestore } = await import("../database/firestoreAdmin.js");
    const db = getAdminFirestore();
    const ref = followRef(a, b);
    await db.collection(ref.collection).doc(ref.id).set({
        followerUid: a,
        followingUid: b,
        createdAt: serverTimestamp(),
    });
    return { followerUid: a, followingUid: b, following: true };
}

export async function unfollowConsumer(followerUid, followingUid) {
    const a = String(followerUid || "").trim();
    const b = String(followingUid || "").trim();
    if (!a || !b) {
        throw Object.assign(new Error("uid required"), { status: 400, code: "UID_REQUIRED" });
    }
    if (getConfiguredStorageBackend() === "memory") {
        memoryFollows.delete(followKey(a, b));
        return { followerUid: a, followingUid: b, following: false };
    }
    const { getAdminFirestore } = await import("../database/firestoreAdmin.js");
    const db = getAdminFirestore();
    const ref = followRef(a, b);
    await db.collection(ref.collection).doc(ref.id).delete();
    return { followerUid: a, followingUid: b, following: false };
}

export async function isFollowingConsumer(followerUid, followingUid) {
    const a = String(followerUid || "").trim();
    const b = String(followingUid || "").trim();
    if (!a || !b) return false;
    if (getConfiguredStorageBackend() === "memory") {
        return memoryFollows.has(followKey(a, b));
    }
    const { getAdminFirestore } = await import("../database/firestoreAdmin.js");
    const db = getAdminFirestore();
    if (!db) return false;
    const ref = followRef(a, b);
    const snap = await db.collection(ref.collection).doc(ref.id).get();
    return snap.exists;
}

export async function listFollowingUids(followerUid, { limit = 500 } = {}) {
    const uid = String(followerUid || "").trim();
    if (!uid) return [];
    const cap = Math.min(Math.max(Number(limit) || 500, 1), 2000);
    if (getConfiguredStorageBackend() === "memory") {
        const out = [];
        for (const key of memoryFollows) {
            if (key.startsWith(`${uid}::`)) out.push(key.split("::")[1]);
        }
        return out.slice(0, cap);
    }
    const { getAdminFirestore } = await import("../database/firestoreAdmin.js");
    const db = getAdminFirestore();
    if (!db) return [];
    const col = ROOT.CONSUMER_FOLLOWS;
    const snap = await db.collection(col).where("followerUid", "==", uid).limit(cap).get();
    return snap.docs.map((d) => d.data()?.followingUid).filter(Boolean);
}

export async function countConsumerFollowers(uid) {
    const id = String(uid || "").trim();
    if (!id) return 0;
    if (getConfiguredStorageBackend() === "memory") {
        let n = 0;
        for (const key of memoryFollows) {
            if (key.endsWith(`::${id}`)) n++;
        }
        return n;
    }
    const { getAdminFirestore } = await import("../database/firestoreAdmin.js");
    const db = getAdminFirestore();
    if (!db) return 0;
    const col = ROOT.CONSUMER_FOLLOWS;
    const snap = await db.collection(col).where("followingUid", "==", id).limit(5000).get();
    return snap.size;
}

export async function countConsumerFollowing(uid) {
    const ids = await listFollowingUids(uid, { limit: 5000 });
    return ids.length;
}