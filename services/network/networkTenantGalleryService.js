/**
 * Discover company gallery — per-image likes and comments (Instagram-style feed).
 */
import { createHash, randomUUID } from "node:crypto";
import { NETWORK_COLLECTIONS } from "../database/schema.js";
import { createNetworkCollection } from "./networkCollectionStore.js";
import { getConsumerProfile } from "../users/consumerProfileService.js";
import { getUserProfile } from "../auth/authService.js";
import { getDiscoverCompanyPublicCard } from "../users/businessDirectoryService.js";

const likesCol = createNetworkCollection(NETWORK_COLLECTIONS.TENANT_GALLERY_LIKES);
const commentsCol = createNetworkCollection(NETWORK_COLLECTIONS.TENANT_GALLERY_COMMENTS);

const MAX_COMMENT = 600;

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

export function galleryPostId(companyId, imageUrl, galleryId = null) {
    const id = String(companyId || "").trim();
    const raw = galleryId
        ? `${id}|gal|${String(galleryId).trim()}`
        : `${id}|${String(imageUrl || "").trim()}`;
    return `gpost_${createHash("sha256").update(raw).digest("hex").slice(0, 32)}`;
}

async function authorPublicFields(uid) {
    const [consumer, global] = await Promise.all([getConsumerProfile(uid), getUserProfile(uid)]);
    if (!consumer) throw err(404, "CONSUMER_PROFILE_NOT_FOUND", "Sarah App profile required.");
    const name =
        String(consumer.preferredName || consumer.firstName || consumer.fullName || "Member").trim() || "Member";
    const photoURL = global?.photoURL ? String(global.photoURL) : null;
    return { authorName: name, authorPhotoUrl: photoURL };
}

/** Portal-published gallery rows `{ imageUrl, caption?, id? }` (deduped by imageUrl). */
async function galleryPostsPoolForCompany(companyId) {
    const card = await getDiscoverCompanyPublicCard(companyId);
    const seen = new Set();
    /** @type {{ imageUrl: string, caption: string|null, galleryId: string|null }[]} */
    const pool = [];
    const push = (imageUrl, caption, galleryId) => {
        const u = String(imageUrl || "").trim();
        if (!u || seen.has(u)) return;
        seen.add(u);
        const cap = caption ? String(caption).trim().slice(0, 160) : null;
        pool.push({ imageUrl: u, caption: cap || null, galleryId: galleryId ? String(galleryId).trim() : null });
    };
    for (const g of Array.isArray(card.gallery) ? card.gallery : []) {
        if (typeof g === "string") push(g, null, null);
        else push(g?.imageUrl || g?.src, g?.caption, g?.id);
    }
    if (!pool.length && card.coverUrl) push(card.coverUrl, null, null);
    if (!pool.length && card.logoUrl) push(card.logoUrl, null, null);
    return pool;
}

/**
 * Paginated gallery posts (cycles the image pool for endless scroll).
 */
export async function listCompanyGalleryPosts(companyId, opts = {}) {
    const id = String(companyId || "").slice(0, 120);
    if (!id) throw err(400, "COMPANY_ID_REQUIRED", "companyId is required.");
    const pool = await galleryPostsPoolForCompany(id);
    if (!pool.length) {
        return { companyId: id, posts: [], poolSize: 0, nextOffset: null };
    }
    const offset = Math.max(0, Number(opts.offset) || 0);
    const limit = Math.min(Math.max(Number(opts.limit) || 8, 1), 24);
    const viewerUid = opts.viewerUid || null;

    const likes = await likesCol.list({ limit: 8000 });
    const likeCountByPost = new Map();
    const viewerLiked = new Set();
    for (const row of likes) {
        if (!row?.postId) continue;
        likeCountByPost.set(row.postId, (likeCountByPost.get(row.postId) || 0) + 1);
        if (viewerUid && row.uid === viewerUid) viewerLiked.add(row.postId);
    }

    const comments = (await commentsCol.list({ limit: 8000 })).filter((c) => c?.postId);
    const commentCountByPost = new Map();
    for (const c of comments) {
        commentCountByPost.set(c.postId, (commentCountByPost.get(c.postId) || 0) + 1);
    }

    const posts = [];
    for (let i = 0; i < limit; i++) {
        const poolIndex = (offset + i) % pool.length;
        const row = pool[poolIndex];
        const imageUrl = row.imageUrl;
        const postId = galleryPostId(id, imageUrl, row.galleryId);
        posts.push({
            postId,
            companyId: id,
            imageUrl,
            caption: row.caption || null,
            galleryId: row.galleryId || null,
            poolIndex,
            likeCount: likeCountByPost.get(postId) || 0,
            commentCount: commentCountByPost.get(postId) || 0,
            viewerLiked: viewerLiked.has(postId),
        });
    }

    const nextOffset = offset + limit;
    return {
        companyId: id,
        poolSize: pool.length,
        posts,
        nextOffset,
        hasMore: pool.length > 0,
    };
}

export async function likeGalleryPost(uid, postId) {
    const pid = String(postId || "").trim();
    if (!pid) throw err(400, "POST_ID_REQUIRED", "postId is required.");
    const likeId = `gl_${pid}__${uid}`;
    const existing = await likesCol.get(likeId);
    if (existing) {
        await likesCol.delete(likeId);
        const count = (await likesCol.list({ limit: 8000 })).filter((r) => r.postId === pid).length;
        return { postId: pid, likeCount: count, liked: false };
    }
    await likesCol.put(likeId, { likeId, postId: pid, uid, createdAt: new Date().toISOString() }, { merge: false });
    const count = (await likesCol.list({ limit: 8000 })).filter((r) => r.postId === pid).length;
    return { postId: pid, likeCount: count, liked: true };
}

export async function listGalleryComments(postId, opts = {}) {
    const pid = String(postId || "").trim();
    if (!pid) throw err(400, "POST_ID_REQUIRED", "postId is required.");
    const offset = Math.max(0, Number(opts.offset) || 0);
    const limit = Math.min(Math.max(Number(opts.limit) || 20, 1), 50);
    const rows = (await commentsCol.list({ limit: 3000 }))
        .filter((r) => r?.postId === pid && r.status !== "hidden")
        .sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
    const slice = rows.slice(offset, offset + limit);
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
    const comments = [];
    for (const row of slice) {
        const author = await metaFor(row.authorUid);
        comments.push({
            commentId: row.commentId,
            postId: pid,
            body: row.body || "",
            createdAt: row.createdAt,
            authorUid: row.authorUid,
            authorName: author.authorName,
            authorPhotoUrl: author.authorPhotoUrl,
        });
    }
    return {
        postId: pid,
        comments,
        total: rows.length,
        nextOffset: offset + slice.length < rows.length ? offset + limit : null,
    };
}

export async function addGalleryComment(uid, postId, body) {
    const pid = String(postId || "").trim();
    if (!pid) throw err(400, "POST_ID_REQUIRED", "postId is required.");
    const text = String(body || "").trim().slice(0, MAX_COMMENT);
    if (!text) throw err(400, "COMMENT_EMPTY", "Write a comment.");
    await authorPublicFields(uid);
    const commentId = `gc_${randomUUID()}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
    const now = new Date().toISOString();
    await commentsCol.put(
        commentId,
        {
            commentId,
            postId: pid,
            authorUid: uid,
            body: text,
            status: "published",
            createdAt: now,
        },
        { merge: false }
    );
    const author = await authorPublicFields(uid);
    return {
        comment: {
            commentId,
            postId: pid,
            body: text,
            createdAt: now,
            authorUid: uid,
            authorName: author.authorName,
            authorPhotoUrl: author.authorPhotoUrl,
        },
    };
}