/**
 * Consumer-authored Status posts (Sarah App — Facebook-style timeline).
 */
import { randomUUID } from "node:crypto";
import { NETWORK_COLLECTIONS } from "../database/schema.js";
import { createNetworkCollection } from "./networkCollectionStore.js";
import { getConsumerProfile } from "../users/consumerProfileService.js";
import { publicConsumerAvatarPath, resolveConsumerPhotoUrlForUid } from "../users/consumerAvatarService.js";
import { appendStatusFeedTokenToChatMediaUrl } from "../users/chatMediaService.js";
import { getPublishedStatusPost, listPublicStatusFeed } from "./networkStatusPostService.js";

const postsCol = createNetworkCollection(NETWORK_COLLECTIONS.CONSUMER_STATUS_POSTS);
const reactionsCol = createNetworkCollection(NETWORK_COLLECTIONS.CONSUMER_STATUS_POST_REACTIONS);
const commentsCol = createNetworkCollection(NETWORK_COLLECTIONS.CONSUMER_STATUS_COMMENTS);
const stpReactionsCol = createNetworkCollection(NETWORK_COLLECTIONS.STATUS_POST_REACTIONS);

const MAX_BODY = 5000;
const MAX_URL = 800;
/** @type {Map<string, { at: number, meta: object }>} */
const authorMetaCache = new Map();
const AUTHOR_META_CACHE_MS = 120_000;

function err(status, code, message) {
    return Object.assign(new Error(message), { status, code });
}

function normalizeChatMediaContentPath(url) {
    const trimmed = String(url || "").trim();
    if (!trimmed) return null;
    try {
        const u = /^https?:\/\//i.test(trimmed) ? new URL(trimmed) : new URL(trimmed, "https://api.local");
        if (!u.pathname.includes("/api/chat/media/") || !u.pathname.includes("/content")) return null;
        return u.pathname;
    } catch {
        return null;
    }
}

function assertMediaUrl(url, label) {
    const trimmed = String(url || "").trim().slice(0, MAX_URL);
    if (!trimmed) return null;
    const path = normalizeChatMediaContentPath(trimmed);
    if (path) return path;
    throw err(400, "MEDIA_URL_INVALID", `${label} must be a completed chat media URL.`);
}

function parseScheduleAt(value) {
    if (!value) return null;
    const t = new Date(value);
    if (Number.isNaN(t.getTime())) throw err(400, "SCHEDULE_INVALID", "scheduledAt must be a valid ISO date-time.");
    return t.toISOString();
}

function normPost(doc) {
    if (!doc?.postId) return null;
    return {
        postId: doc.postId,
        publisherType: "user",
        authorUid: doc.authorUid,
        body: doc.body || "",
        imageUrl: doc.imageUrl || null,
        videoUrl: doc.videoUrl || null,
        reactions: Number(doc.reactions) || 0,
        status: doc.status || "published",
        scheduledAt: doc.scheduledAt || null,
        publishedAt: doc.publishedAt ?? doc.createdAt,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt || doc.createdAt,
        publishSource: doc.publishSource || "consumer_app",
        operatorUid: doc.operatorUid || null,
        editorialDisclosure: doc.editorialDisclosure || null,
        contentKind: doc.contentKind || "post",
        sponsored: doc.sponsored || null,
        seedLibraryKey: doc.seedLibraryKey || null,
    };
}

/** @param {string} uid */
export async function assertConsumerCanPublishStatus(uid) {
    const consumer = await getConsumerProfile(uid).catch(() => null);
    if (!consumer) throw err(404, "CONSUMER_PROFILE_NOT_FOUND", "Sarah App profile required.");
    const restrictions = consumer.platformSafety?.restrictions || [];
    if (restrictions.includes("status_publish")) {
        throw err(403, "STATUS_PUBLISH_RESTRICTED", "Status publishing is restricted on this account.");
    }
    if (
        process.env.STATUS_SEED_CONSUMER_POSTING_DISABLED === "true" &&
        consumer.editorialSeed?.isEditorialAccount
    ) {
        throw err(403, "SEED_CONSUMER_POSTING_DISABLED", "This starter account is managed from Mission Control.");
    }
}

function withSignedStatusFeedMedia(post) {
    if (!post) return post;
    const next = { ...post };
    if (next.imageUrl) next.imageUrl = appendStatusFeedTokenToChatMediaUrl(next.imageUrl);
    if (next.videoUrl) next.videoUrl = appendStatusFeedTokenToChatMediaUrl(next.videoUrl);
    return next;
}

async function latestPublishedStatusImageForAuthor(uid) {
    const authorUid = String(uid || "").trim();
    if (!authorUid) return null;
    const rows = await postsCol.list({ limit: 500 });
    const hit = rows
        .filter((p) => p?.authorUid === authorUid && p.status === "published" && p.imageUrl)
        .sort((a, b) => String(b.publishedAt || b.createdAt).localeCompare(String(a.publishedAt || a.createdAt)))[0];
    if (!hit?.imageUrl) return null;
    return appendStatusFeedTokenToChatMediaUrl(hit.imageUrl);
}

async function authorPublicFields(uid) {
    const key = String(uid || "").trim();
    const hit = key ? authorMetaCache.get(key) : null;
    if (hit && Date.now() - hit.at < AUTHOR_META_CACHE_MS) return hit.meta;
    const consumer = await getConsumerProfile(uid).catch(() => null);
    if (!consumer) throw err(404, "CONSUMER_PROFILE_NOT_FOUND", "Sarah App profile required.");
    const name =
        String(consumer.preferredName || consumer.firstName || consumer.fullName || "Member").trim() || "Member";
    const photoURL =
        (await resolveConsumerPhotoUrlForUid(uid)) || (await latestPublishedStatusImageForAuthor(uid)) || null;
    const meta = {
        authorName: name,
        authorPhotoUrl: photoURL,
        authorAvatarUrl: photoURL ? publicConsumerAvatarPath(key) : null,
        authorVerified: Boolean(consumer.platformVerified),
        editorialDisclosure: consumer.editorialSeed?.isEditorialAccount
            ? {
                  isEditorialAccount: true,
                  label: consumer.editorialSeed.publicLabel || "Starter community profile",
                  managedBy: "ZiricAI",
              }
            : null,
    };
    if (key) authorMetaCache.set(key, { at: Date.now(), meta });
    return meta;
}

/**
 * @param {string} uid
 * @param {{ body?: string, imageUrl?: string, videoUrl?: string }} input
 */
async function putConsumerStatusPostDoc(uid, input = {}, meta = {}) {
    const body = String(input?.body || "").trim().slice(0, MAX_BODY);
    const imageUrl = input?.imageUrl ? assertMediaUrl(input.imageUrl, "Image") : null;
    const videoUrl = input?.videoUrl ? assertMediaUrl(input.videoUrl, "Video") : null;
    if (!body && !imageUrl && !videoUrl) throw err(400, "POST_EMPTY", "Write something or attach media.");
    if (imageUrl && videoUrl) throw err(400, "POST_MEDIA_CONFLICT", "Attach an image or a video, not both.");
    const publishMode = String(input.publish || "now").toLowerCase();
    const scheduledAt = parseScheduleAt(input?.scheduledAt);
    const scheduleFuture = scheduledAt && new Date(scheduledAt).getTime() > Date.now() + 5000;
    const isScheduled = publishMode === "schedule" || (publishMode !== "draft" && scheduleFuture);
    const isDraft = publishMode === "draft";
    if (publishMode === "schedule" && !scheduledAt) {
        throw err(400, "SCHEDULE_REQUIRED", "scheduledAt is required for scheduled posts.");
    }
    const maxAhead = Date.now() + 90 * 86400000;
    if (isScheduled && scheduledAt && new Date(scheduledAt).getTime() > maxAhead) {
        throw err(400, "SCHEDULE_TOO_FAR", "Schedule within the next 90 days.");
    }
    const postId = input.postId || `csp_${randomUUID()}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
    const now = new Date().toISOString();
    let status = "published";
    let publishedAt = now;
    if (isDraft) {
        status = "draft";
        publishedAt = null;
    } else if (isScheduled) {
        status = "scheduled";
        publishedAt = null;
    }
    const doc = {
        postId,
        authorUid: uid,
        body,
        imageUrl,
        videoUrl,
        reactions: 0,
        status,
        scheduledAt: isScheduled ? scheduledAt : null,
        publishedAt,
        createdAt: input.createdAt || now,
        updatedAt: now,
        publishSource: meta.publishSource || "consumer_app",
        operatorUid: meta.operatorUid || null,
        editorialDisclosure: meta.editorialDisclosure || null,
        contentKind: input.contentKind ? String(input.contentKind).slice(0, 40) : "post",
        sponsored: input.sponsored || null,
        seedLibraryKey: input.seedLibraryKey ? String(input.seedLibraryKey).slice(0, 120) : null,
    };
    await postsCol.put(postId, doc, { merge: false });
    return doc;
}

export async function createConsumerStatusPost(uid, input = {}) {
    await assertConsumerCanPublishStatus(uid);
    const authorMeta = await authorPublicFields(uid);
    const doc = await putConsumerStatusPostDoc(uid, { ...input, publish: "now" }, { publishSource: "consumer_app" });
    return withSignedStatusFeedMedia({ ...normPost(doc), ...authorMeta, publisherType: "user" });
}

export async function createGovernanceConsumerStatusPost(uid, input = {}) {
    const doc = await putConsumerStatusPostDoc(uid, input, {
        publishSource: "mission_control",
        operatorUid: input.operatorUid || null,
        editorialDisclosure: input.editorialDisclosure || null,
    });
    const authorMeta = await authorPublicFields(uid);
    return withSignedStatusFeedMedia({ ...normPost(doc), ...authorMeta, publisherType: "user" });
}

export async function findConsumerPostBySeedLibraryKey(authorUid, seedLibraryKey) {
    const uid = String(authorUid || "").trim();
    const key = String(seedLibraryKey || "").trim();
    if (!uid || !key) return null;
    const rows = await postsCol.list({ limit: 500 });
    const hit = rows.find((r) => r?.authorUid === uid && r?.seedLibraryKey === key && r?.status !== "deleted");
    return hit ? normPost(hit) : null;
}

export async function listConsumerStatusPostsForGovernance(uid, { limit = 100 } = {}) {
    const authorUid = String(uid || "").trim();
    if (!authorUid) return [];
    const max = Math.min(Math.max(Number(limit) || 100, 1), 200);
    const rows = await postsCol.list({ limit: 500 });
    return rows
        .map(normPost)
        .filter((p) => p && p.authorUid === authorUid && p.status !== "deleted")
        .sort((a, b) => {
            const ka = a.status === "scheduled" ? a.scheduledAt : a.publishedAt || a.createdAt;
            const kb = b.status === "scheduled" ? b.scheduledAt : b.publishedAt || b.createdAt;
            return String(kb || "").localeCompare(String(ka || ""));
        })
        .slice(0, max);
}

export async function updateGovernanceConsumerStatusPost(uid, postId, input = {}) {
    const id = String(postId || "").trim();
    const existing = normPost(await postsCol.get(id));
    if (!existing || existing.authorUid !== uid) throw err(404, "NOT_FOUND", "Post not found.");
    if (existing.status === "deleted") throw err(404, "NOT_FOUND", "Post not found.");
    const body = String(input?.body ?? existing.body ?? "").trim().slice(0, MAX_BODY);
    const now = new Date().toISOString();
    const next = {
        ...existing,
        body,
        contentKind: input.contentKind ? String(input.contentKind).slice(0, 40) : existing.contentKind,
        updatedAt: now,
    };
    if (input.scheduledAt) {
        next.scheduledAt = parseScheduleAt(input.scheduledAt);
        next.status = "scheduled";
        next.publishedAt = null;
    }
    await postsCol.put(id, next, { merge: true });
    return normPost(next);
}

export async function promoteGovernanceDraftOrSchedule(uid, postId, operatorUid = null) {
    const id = String(postId || "").trim();
    const existing = normPost(await postsCol.get(id));
    if (!existing || existing.authorUid !== uid) throw err(404, "NOT_FOUND", "Post not found.");
    if (existing.status !== "draft" && existing.status !== "scheduled") {
        throw err(400, "POST_NOT_DRAFT", "Only draft or scheduled posts can be published.");
    }
    const now = new Date().toISOString();
    const next = {
        ...existing,
        status: "published",
        publishedAt: now,
        updatedAt: now,
        operatorUid: operatorUid || existing.operatorUid,
        publishSource: "mission_control",
    };
    await postsCol.put(id, next, { merge: true });
    const authorMeta = await authorPublicFields(uid);
    return withSignedStatusFeedMedia({ ...next, ...authorMeta, publisherType: "user" });
}

export async function deleteGovernanceConsumerStatusPost(uid, postId) {
    return deleteConsumerStatusPost(uid, postId);
}

export async function promoteDueConsumerScheduledPosts() {
    const rows = await postsCol.list({ limit: 500 });
    const now = Date.now();
    let promoted = 0;
    for (const raw of rows) {
        const doc = normPost(raw);
        if (!doc || doc.status !== "scheduled" || !doc.scheduledAt) continue;
        if (new Date(doc.scheduledAt).getTime() > now) continue;
        const next = {
            ...raw,
            status: "published",
            publishedAt: doc.scheduledAt,
            updatedAt: new Date().toISOString(),
        };
        await postsCol.put(doc.postId, next, { merge: true });
        promoted += 1;
    }
    return promoted;
}

/**
 * @param {string} uid
 * @param {string} postId
 * @param {{ body?: string }} input
 */
export async function updateConsumerStatusPost(uid, postId, input = {}) {
    const id = String(postId || "").trim();
    if (!id.startsWith("csp_")) throw err(400, "POST_ID_INVALID", "Invalid consumer post id.");
    const existing = normPost(await postsCol.get(id));
    if (!existing || existing.status !== "published") throw err(404, "NOT_FOUND", "Post not found.");
    if (existing.authorUid !== uid) throw err(403, "FORBIDDEN", "You can only edit your own posts.");
    const body = String(input?.body ?? existing.body ?? "").trim().slice(0, MAX_BODY);
    const imageUrl = existing.imageUrl;
    const videoUrl = existing.videoUrl;
    if (!body && !imageUrl && !videoUrl) throw err(400, "POST_EMPTY", "Write something or keep media.");
    const now = new Date().toISOString();
    const doc = { ...existing, body, updatedAt: now };
    await postsCol.put(id, doc, { merge: true });
    return publicizeConsumerPost(normPost(doc));
}

/**
 * @param {string} uid
 * @param {string} postId
 */
export async function deleteConsumerStatusPost(uid, postId) {
    const id = String(postId || "").trim();
    if (!id.startsWith("csp_")) throw err(400, "POST_ID_INVALID", "Invalid consumer post id.");
    const existing = normPost(await postsCol.get(id));
    if (!existing || existing.status === "deleted") throw err(404, "NOT_FOUND", "Post not found.");
    if (existing.status !== "published" && existing.publishSource !== "mission_control") {
        throw err(404, "NOT_FOUND", "Post not found.");
    }
    if (existing.authorUid !== uid) throw err(403, "FORBIDDEN", "You can only delete your own posts.");
    const now = new Date().toISOString();
    await postsCol.put(id, { status: "deleted", updatedAt: now }, { merge: true });
    return { postId: id, deleted: true };
}

export async function publicizeConsumerPost(post) {
    if (!post?.authorUid) return withSignedStatusFeedMedia(post);
    const meta = await authorPublicFields(post.authorUid);
    return withSignedStatusFeedMedia({ ...post, ...meta, publisherType: "user" });
}

export async function listConsumerPostsByAuthor(uid, { limit = 50 } = {}) {
    const authorUid = String(uid || "").trim();
    if (!authorUid) return [];
    const max = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const rows = await postsCol.list({ limit: 500 });
    const published = rows
        .map(normPost)
        .filter((p) => p && p.authorUid === authorUid && p.status === "published")
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, max);
    const out = [];
    for (const p of published) {
        out.push(await publicizeConsumerPost(p));
    }
    return out;
}

export async function listConsumerPostsForPublicFeed({ limit = 40 } = {}) {
    await promoteDueConsumerScheduledPosts();
    const max = Math.min(Math.max(Number(limit) || 40, 1), 100);
    const now = Date.now();
    const rows = await postsCol.list({ limit: 500 });
    const published = rows
        .map(normPost)
        .filter((p) => {
            if (!p || p.status !== "published") return false;
            const at = p.publishedAt || p.createdAt;
            return !at || new Date(at).getTime() <= now;
        })
        .sort((a, b) => String(b.publishedAt || b.createdAt).localeCompare(String(a.publishedAt || a.createdAt)))
        .slice(0, max);

    const authorCache = new Map();
    const out = [];
    for (const p of published) {
        let meta = authorCache.get(p.authorUid);
        if (!meta) {
            meta = await authorPublicFields(p.authorUid).catch(() => ({
                authorName: "Member",
                authorPhotoUrl: null,
                authorVerified: false,
            }));
            authorCache.set(p.authorUid, meta);
        }
        out.push(withSignedStatusFeedMedia({ ...p, ...meta, publisherType: "user" }));
    }
    return out;
}

async function viewerReactedPostIds(uid, postIds = []) {
    const reacted = new Set();
    if (!uid || !postIds.length) return reacted;
    await Promise.all(
        postIds.map(async (postId) => {
            const reactionId = `${postId}__${uid}`;
            if (postId.startsWith("csp_")) {
                if (await reactionsCol.get(reactionId)) reacted.add(postId);
            } else if (postId.startsWith("stp_")) {
                if (await stpReactionsCol.get(reactionId)) reacted.add(postId);
            }
        })
    );
    return reacted;
}

async function commentBundlesForPosts(postIds = [], { previewLimit = 4 } = {}) {
    /** @type {Map<string, { count: number, preview: object[] }>} */
    const map = new Map();
    for (const postId of postIds) {
        map.set(postId, { count: 0, preview: [] });
    }
    if (!postIds.length) return map;
    const idSet = new Set(postIds);
    const rows = await commentsCol.list({ limit: 2000 });
    const sorted = rows
        .filter((r) => r?.postId && idSet.has(r.postId))
        .sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
    const authorCache = new Map();
    for (const row of sorted) {
        const pack = map.get(row.postId);
        if (!pack) continue;
        pack.count += 1;
        if (pack.preview.length >= previewLimit) continue;
        let meta = authorCache.get(row.authorUid);
        if (!meta && row.authorUid) {
            meta = await authorPublicFields(row.authorUid).catch(() => ({
                authorName: "Member",
                authorPhotoUrl: null,
            }));
            authorCache.set(row.authorUid, meta);
        }
        pack.preview.push({
            commentId: row.commentId,
            postId: row.postId,
            body: row.body || "",
            parentCommentId: row.parentCommentId || null,
            createdAt: row.createdAt,
            authorName: meta?.authorName || "Member",
            authorPhotoUrl: meta?.authorPhotoUrl || null,
        });
    }
    return map;
}

async function assertPublishedFeedPost(postId) {
    if (postId.startsWith("csp_")) {
        const doc = await postsCol.get(postId);
        if (!doc || doc.status !== "published") throw err(404, "POST_NOT_FOUND", "Post not found.");
        return;
    }
    if (postId.startsWith("stp_")) {
        const doc = await getPublishedStatusPost(postId);
        if (!doc) throw err(404, "POST_NOT_FOUND", "Post not found.");
        return;
    }
    throw err(400, "POST_ID_INVALID", "Unknown post.");
}

/**
 * @param {string} postId
 * @param {string} uid
 * @param {{ body?: string, parentCommentId?: string }} input
 */
/**
 * @param {string} postId
 * @param {{ limit?: number }} opts
 */
export async function listStatusFeedComments(postId, { limit = 200 } = {}) {
    const id = String(postId || "").trim();
    await assertPublishedFeedPost(id);
    const max = Math.min(Math.max(Number(limit) || 200, 1), 500);
    const rows = await commentsCol.list({ limit: 2000 });
    const filtered = rows
        .filter((r) => r?.postId === id)
        .sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")))
        .slice(0, max);
    const authorCache = new Map();
    const out = [];
    for (const row of filtered) {
        let meta = authorCache.get(row.authorUid);
        if (!meta && row.authorUid) {
            meta = await authorPublicFields(row.authorUid).catch(() => ({
                authorName: "Member",
                authorPhotoUrl: null,
            }));
            authorCache.set(row.authorUid, meta);
        }
        out.push({
            commentId: row.commentId,
            postId: row.postId,
            body: row.body || "",
            parentCommentId: row.parentCommentId || null,
            createdAt: row.createdAt,
            authorName: meta?.authorName || "Member",
            authorPhotoUrl: meta?.authorPhotoUrl || null,
        });
    }
    return out;
}

export async function createStatusFeedComment(postId, uid, input = {}) {
    const body = String(input?.body || "").trim().slice(0, 500);
    if (!body) throw err(400, "COMMENT_EMPTY", "Write a comment.");
    const parentCommentId = input?.parentCommentId ? String(input.parentCommentId).trim() : null;
    await assertPublishedFeedPost(postId);
    const meta = await authorPublicFields(uid);
    const commentId = `csc_${randomUUID()}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
    const now = new Date().toISOString();
    const doc = {
        commentId,
        postId,
        authorUid: uid,
        body,
        parentCommentId,
        createdAt: now,
    };
    await commentsCol.put(commentId, doc, { merge: false });
    return {
        commentId,
        postId,
        body,
        parentCommentId,
        createdAt: now,
        authorName: meta.authorName,
        authorPhotoUrl: meta.authorPhotoUrl,
    };
}

/**
 * Pilot: include every published consumer Status post (small user base).
 * Company posts fill remaining slots up to `limit`.
 */
const STATUS_FEED_PILOT_ALL_CONSUMER_POSTS = true;

/** Merged company + consumer feed for GET /status-feed */
export async function listMergedPublicStatusFeed({ limit = 40, viewerUid = null, offset = 0 } = {}) {
    await promoteDueConsumerScheduledPosts();
    const max = Math.min(Math.max(Number(limit) || 40, 1), 100);
    const skip = Math.max(Number(offset) || 0, 0);
    const consumerLimit = STATUS_FEED_PILOT_ALL_CONSUMER_POSTS ? 100 : max;
    const companyLimit = STATUS_FEED_PILOT_ALL_CONSUMER_POSTS ? Math.min(30, max) : max;
    const [companyPosts, consumerPosts] = await Promise.all([
        listPublicStatusFeed({ limit: companyLimit }),
        listConsumerPostsForPublicFeed({ limit: consumerLimit }),
    ]);
    const companyCards = companyPosts.map((p) => ({
        ...p,
        publisherType: "company",
        sortAt: p.publishedAt || p.createdAt,
    }));
    const consumerCards = consumerPosts.map((p) => ({
        ...p,
        publisherType: "user",
        sortAt: p.publishedAt || p.createdAt,
    }));
    let merged;
    if (STATUS_FEED_PILOT_ALL_CONSUMER_POSTS) {
        merged = [...consumerCards, ...companyCards].sort((a, b) =>
            String(b.sortAt || "").localeCompare(String(a.sortAt || ""))
        );
    } else {
        merged = [...companyCards, ...consumerCards].sort((a, b) =>
            String(b.sortAt || "").localeCompare(String(a.sortAt || ""))
        );
    }
    merged = merged.slice(skip, skip + max);
    const postIds = merged.map((p) => p.postId).filter(Boolean);
    const [reacted, commentMap] = await Promise.all([
        viewerReactedPostIds(viewerUid, postIds),
        commentBundlesForPosts(postIds, { previewLimit: 4 }),
    ]);
    return merged.map((p) => {
        const comments = commentMap.get(p.postId) || { count: 0, preview: [] };
        return {
            ...p,
            viewerReacted: reacted.has(p.postId),
            commentCount: comments.count,
            previewComments: comments.preview,
        };
    });
}

/**
 * Idempotent like — one reaction per user per post.
 * @param {string} postId
 * @param {string} uid
 */
export async function reactToConsumerStatusPost(postId, uid) {
    const doc = await postsCol.get(postId);
    if (!doc || doc.status !== "published") throw err(404, "POST_NOT_FOUND", "Post not found.");
    const reactionId = `${postId}__${uid}`;
    const existing = await reactionsCol.get(reactionId);
    if (existing) {
        return { reactions: Number(doc.reactions) || 0, postId, alreadyReacted: true };
    }
    const now = new Date().toISOString();
    await reactionsCol.put(
        reactionId,
        { reactionId, postId, uid, createdAt: now },
        { merge: false }
    );
    const next = { ...doc, reactions: (Number(doc.reactions) || 0) + 1, updatedAt: now };
    await postsCol.put(postId, next, { merge: false });
    return { reactions: next.reactions, postId, alreadyReacted: false };
}

export function clearConsumerStatusPostsForTests() {
    postsCol.clearMemory();
    reactionsCol.clearMemory();
    commentsCol.clearMemory();
}
