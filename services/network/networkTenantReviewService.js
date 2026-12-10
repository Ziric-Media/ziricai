/**
 * Discover tenant reviews — star ratings, comments, likes, and replies.
 */
import { randomUUID } from "node:crypto";
import { NETWORK_COLLECTIONS } from "../database/schema.js";
import { createNetworkCollection } from "./networkCollectionStore.js";
import { getConsumerProfile } from "../users/consumerProfileService.js";
import { getUserProfile } from "../auth/authService.js";
import { assertCompanyDiscoverableAsync } from "../users/businessDirectoryService.js";

const reviewsCol = createNetworkCollection(NETWORK_COLLECTIONS.TENANT_REVIEWS);
const likesCol = createNetworkCollection(NETWORK_COLLECTIONS.TENANT_REVIEW_LIKES);
const repliesCol = createNetworkCollection(NETWORK_COLLECTIONS.TENANT_REVIEW_REPLIES);
const statsCol = createNetworkCollection(NETWORK_COLLECTIONS.TENANT_REVIEW_STATS);

const MAX_BODY = 2000;
const MAX_REPLY = 800;

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

async function authorPublicFields(uid) {
    const [consumer, global] = await Promise.all([getConsumerProfile(uid), getUserProfile(uid)]);
    if (!consumer) throw err(404, "CONSUMER_PROFILE_NOT_FOUND", "Sarah App profile required.");
    const name =
        String(consumer.preferredName || consumer.firstName || consumer.fullName || "Member").trim() || "Member";
    const photoURL = global?.photoURL ? String(global.photoURL) : null;
    return { authorName: name, authorPhotoUrl: photoURL };
}

async function assertListedCompany(companyId) {
    const id = String(companyId || "").slice(0, 120);
    if (!id) throw err(400, "COMPANY_ID_REQUIRED", "companyId is required.");
    await assertCompanyDiscoverableAsync(id);
    return id;
}

async function recomputeReviewStats(companyId) {
    const rows = (await reviewsCol.list({ limit: 2000 })).filter((r) => r?.companyId === companyId && r.status !== "hidden");
    const ratings = rows.map((r) => Number(r.rating)).filter((n) => Number.isFinite(n) && n >= 1 && n <= 5);
    const reviewCount = ratings.length;
    const avgRating = reviewCount ? Math.round((ratings.reduce((a, b) => a + b, 0) / reviewCount) * 10) / 10 : null;
    const now = new Date().toISOString();
    await statsCol.put(
        companyId,
        { companyId, avgRating, reviewCount, updatedAt: now },
        { merge: true }
    );
    return { avgRating, reviewCount };
}

export async function getTenantReviewStats(companyId) {
    const id = String(companyId || "").slice(0, 120);
    if (!id) return { avgRating: null, reviewCount: 0 };
    const doc = await statsCol.get(id);
    if (doc) {
        return {
            avgRating: doc.avgRating ?? null,
            reviewCount: Number(doc.reviewCount) || 0,
        };
    }
    return recomputeReviewStats(id).catch(() => ({ avgRating: null, reviewCount: 0 }));
}

/**
 * @param {string} companyId
 * @param {{ viewerUid?: string|null, limit?: number }} [opts]
 */
export async function listTenantReviews(companyId, opts = {}) {
    const id = await assertListedCompany(companyId);
    const max = Math.min(Math.max(Number(opts.limit) || 40, 1), 80);
    const offset = Math.max(0, Number(opts.offset) || 0);
    const focusReviewId = opts.reviewId ? String(opts.reviewId).trim() : "";
    const viewerUid = opts.viewerUid || null;
    const allRows = (await reviewsCol.list({ limit: 2000 }))
        .filter((r) => r?.companyId === id && r.status !== "hidden")
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    const total = allRows.length;
    let rows = allRows;
    if (focusReviewId) {
        const focus = allRows.find((r) => r.reviewId === focusReviewId);
        rows = focus ? [focus] : [];
    } else {
        rows = allRows.slice(offset, offset + max);
    }

    const reviewIds = rows.map((r) => r.reviewId);
    const allReplies = (await repliesCol.list({ limit: 3000 })).filter((r) => reviewIds.includes(r.reviewId));
    const repliesByReview = new Map();
    for (const rep of allReplies) {
        const list = repliesByReview.get(rep.reviewId) || [];
        list.push(rep);
        repliesByReview.set(rep.reviewId, list);
    }
    for (const [rid, list] of repliesByReview) {
        list.sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
        repliesByReview.set(rid, list);
    }

    const authorCache = new Map();
    async function metaFor(uid) {
        if (!uid) return { authorName: "Member", authorPhotoUrl: null };
        if (authorCache.has(uid)) return authorCache.get(uid);
        const m = await authorPublicFields(uid).catch(() => ({
            authorName: "Member",
            authorPhotoUrl: null,
        }));
        authorCache.set(uid, m);
        return m;
    }

    const likedKeys = new Set();
    if (viewerUid) {
        const likes = await likesCol.list({ limit: 4000 });
        for (const like of likes) {
            if (like.uid === viewerUid && like.targetId) likedKeys.add(`${like.targetType}:${like.targetId}`);
        }
    }

    const stats = await getTenantReviewStats(id);
    const reviews = [];
    for (const row of rows) {
        const author = await metaFor(row.authorUid);
        const replies = [];
        for (const rep of repliesByReview.get(row.reviewId) || []) {
            const rAuthor = await metaFor(rep.authorUid);
            replies.push({
                replyId: rep.replyId,
                reviewId: rep.reviewId,
                body: rep.body || "",
                likeCount: Number(rep.likeCount) || 0,
                viewerLiked: viewerUid ? likedKeys.has(`reply:${rep.replyId}`) : false,
                createdAt: rep.createdAt,
                authorUid: rep.authorUid,
                authorName: rAuthor.authorName,
                authorPhotoUrl: rAuthor.authorPhotoUrl,
            });
        }
        reviews.push({
            reviewId: row.reviewId,
            companyId: id,
            rating: Number(row.rating) || 0,
            body: row.body || "",
            likeCount: Number(row.likeCount) || 0,
            replyCount: replies.length,
            viewerLiked: viewerUid ? likedKeys.has(`review:${row.reviewId}`) : false,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt || row.createdAt,
            authorUid: row.authorUid,
            authorName: author.authorName,
            authorPhotoUrl: author.authorPhotoUrl,
            replies,
        });
    }

    const nextOffset = focusReviewId ? null : offset + rows.length < total ? offset + max : null;
    return { companyId: id, stats, reviews, total, nextOffset, focusReviewId: focusReviewId || null };
}

/**
 * @param {string} uid
 * @param {string} companyId
 * @param {{ rating?: number, body?: string }} input
 */
export async function submitTenantReview(uid, companyId, input = {}) {
    const id = await assertListedCompany(companyId);
    const rating = Math.round(Number(input.rating));
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        throw err(400, "RATING_INVALID", "Choose a star rating from 1 to 5.");
    }
    const body = String(input?.body || "").trim().slice(0, MAX_BODY);
    if (!body) throw err(400, "REVIEW_EMPTY", "Write a short review comment.");
    await authorPublicFields(uid);

    const existing = (await reviewsCol.list({ limit: 2000 })).find(
        (r) => r?.companyId === id && r.authorUid === uid && r.status !== "hidden"
    );
    const now = new Date().toISOString();
    if (existing) {
        const next = {
            ...existing,
            rating,
            body,
            updatedAt: now,
        };
        await reviewsCol.put(existing.reviewId, next, { merge: false });
        const stats = await recomputeReviewStats(id);
        const pack = await listTenantReviews(id, { viewerUid: uid, limit: 80 });
        const mine = pack.reviews.find((r) => r.reviewId === existing.reviewId);
        return { review: mine, stats, updated: true };
    }

    const reviewId = `trev_${randomUUID()}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
    const doc = {
        reviewId,
        companyId: id,
        authorUid: uid,
        rating,
        body,
        likeCount: 0,
        status: "published",
        createdAt: now,
        updatedAt: now,
    };
    await reviewsCol.put(reviewId, doc, { merge: false });
    const stats = await recomputeReviewStats(id);
    const pack = await listTenantReviews(id, { viewerUid: uid, limit: 80 });
    const review = pack.reviews.find((r) => r.reviewId === reviewId);
    return { review, stats, updated: false };
}

async function bumpLike(targetType, targetId, uid, getDoc, putDoc, field = "likeCount") {
    const likeId = `${targetType}_${targetId}__${uid}`;
    if (await likesCol.get(likeId)) {
        const doc = await getDoc();
        return { likeCount: Number(doc?.[field]) || 0, alreadyLiked: true };
    }
    const doc = await getDoc();
    if (!doc) throw err(404, "NOT_FOUND", "Review not found.");
    const now = new Date().toISOString();
    await likesCol.put(likeId, { likeId, targetType, targetId, uid, createdAt: now }, { merge: false });
    const nextCount = (Number(doc[field]) || 0) + 1;
    await putDoc({ ...doc, [field]: nextCount, updatedAt: now });
    return { likeCount: nextCount, alreadyLiked: false };
}

export async function likeTenantReview(uid, reviewId) {
    const id = String(reviewId || "").slice(0, 120);
    return bumpLike(
        "review",
        id,
        uid,
        () => reviewsCol.get(id),
        (doc) => reviewsCol.put(id, doc, { merge: false })
    );
}

export async function replyToTenantReview(uid, reviewId, input = {}) {
    const id = String(reviewId || "").slice(0, 120);
    const review = await reviewsCol.get(id);
    if (!review || review.status === "hidden") throw err(404, "REVIEW_NOT_FOUND", "Review not found.");
    const body = String(input?.body || "").trim().slice(0, MAX_REPLY);
    if (!body) throw err(400, "REPLY_EMPTY", "Write a reply.");
    const meta = await authorPublicFields(uid);
    const replyId = `trpl_${randomUUID()}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
    const now = new Date().toISOString();
    const doc = {
        replyId,
        reviewId: id,
        companyId: review.companyId,
        authorUid: uid,
        body,
        likeCount: 0,
        createdAt: now,
    };
    await repliesCol.put(replyId, doc, { merge: false });
    return {
        replyId,
        reviewId: id,
        body,
        likeCount: 0,
        viewerLiked: false,
        createdAt: now,
        authorName: meta.authorName,
        authorPhotoUrl: meta.authorPhotoUrl,
    };
}

export async function likeTenantReviewReply(uid, replyId) {
    const id = String(replyId || "").slice(0, 120);
    return bumpLike(
        "reply",
        id,
        uid,
        () => repliesCol.get(id),
        (doc) => repliesCol.put(id, doc, { merge: false })
    );
}

export function clearTenantReviewsForTests() {
    reviewsCol.clearMemory();
    likesCol.clearMemory();
    repliesCol.clearMemory();
    statsCol.clearMemory();
}