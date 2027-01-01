/**
 * Resolve Sarah App consumer profile photos for tenant inbox (list + detail).
 */
import admin from "firebase-admin";
import { getConsumerProfile } from "./consumerProfileService.js";
import { getUserProfile } from "../auth/authService.js";
import {
    inferChannelFromConversationId,
    resolveSarahAppUidFromRef,
} from "../conversation/tenantConversationRef.js";
import { getAdminFirestore, hasAdminCredentials } from "../database/firestoreAdmin.js";
import { ROOT } from "../database/schema.js";
import { getChatMediaContent, parseChatMediaTokenFromUrl } from "./chatMediaService.js";

/**
 * @param {object} [conv]
 */
export function sarahAppUidFromConversation(conv = {}) {
    const ref = String(conv.customerId || conv.phone || conv.id || conv.conversationId || "").trim();
    if (!ref) return "";
    if (ref.includes("sarah_app") || inferChannelFromConversationId(ref) === "sarah_app") {
        return resolveSarahAppUidFromRef(ref);
    }
    const channel = conv.channel || inferChannelFromConversationId(conv.id || conv.conversationId);
    if (channel === "sarah_app") {
        return resolveSarahAppUidFromRef(conv.externalUserId || ref);
    }
    return "";
}

async function getAuthPhotoUrl(uid) {
    if (!uid || !hasAdminCredentials()) return null;
    try {
        const user = await admin.auth().getUser(uid);
        const url = user?.photoURL ? String(user.photoURL).trim() : "";
        return url || null;
    } catch {
        return null;
    }
}

/**
 * users/{uid} visual fields — Admin Firestore when available (needed when STORAGE_BACKEND=memory).
 * @param {string} uid
 */
export async function getGlobalUserVisualFields(uid) {
    const id = String(uid || "").trim();
    if (!id) return { photoURL: null, coverURL: null };
    if (hasAdminCredentials()) {
        try {
            const db = getAdminFirestore();
            const snap = await db.doc(`${ROOT.USERS}/${id}`).get();
            if (snap.exists) {
                const data = snap.data() || {};
                const photoURL = data.photoURL || data.photoUrl ? String(data.photoURL || data.photoUrl).trim() : null;
                const coverURL = data.coverURL ? String(data.coverURL).trim() : null;
                if (photoURL || coverURL) return { photoURL: photoURL || null, coverURL: coverURL || null };
            }
        } catch {
            /* fall through */
        }
    }
    const global = await getUserProfile(id);
    return {
        photoURL: global?.photoURL || global?.photoUrl ? String(global.photoURL || global.photoUrl).trim() : null,
        coverURL: global?.coverURL ? String(global.coverURL).trim() : null,
    };
}

function parseChatMediaAvatarRef(url) {
    const raw = String(url || "").trim();
    if (!raw.includes("/api/chat/media/") || !raw.includes("/content")) return null;
    const pathOnly = raw.split("?")[0];
    const match = pathOnly.match(/\/api\/chat\/media\/([^/]+)\/content/);
    if (!match) return null;
    return {
        uploadId: decodeURIComponent(match[1]),
        token: parseChatMediaTokenFromUrl(raw) || "",
    };
}

/** Same-origin avatar for `<img src>` (Netlify → Railway proxy). */
export function publicConsumerAvatarPath(uid) {
    const id = String(uid || "").trim();
    if (!id) return null;
    return `/api/users/public/${encodeURIComponent(id)}/avatar`;
}

/**
 * @param {string} photoURL
 */
export async function fetchConsumerAvatarBytes(photoURL) {
    const raw = String(photoURL || "").trim();
    if (!raw) {
        throw Object.assign(new Error("No avatar"), { status: 404, code: "AVATAR_NOT_FOUND" });
    }
    const chatRef = parseChatMediaAvatarRef(raw.startsWith("/") ? raw : raw.replace(/^https?:\/\/[^/]+/i, ""));
    if (chatRef) {
        const { buffer, mimeType } = await getChatMediaContent(chatRef.uploadId, chatRef.token);
        return { buffer, mimeType: mimeType || "image/jpeg" };
    }
    if (raw.startsWith("data:")) {
        const match = /^data:([^;,]+)?(?:;base64)?,(.+)$/i.exec(raw);
        if (!match) {
            throw Object.assign(new Error("Invalid data URL"), { status: 400, code: "AVATAR_DATA_INVALID" });
        }
        const mimeType = String(match[1] || "image/jpeg").trim();
        const buffer = Buffer.from(match[2], "base64");
        if (!buffer.length) {
            throw Object.assign(new Error("Empty avatar"), { status: 404, code: "AVATAR_NOT_FOUND" });
        }
        return { buffer, mimeType };
    }
    if (!/^https?:\/\//i.test(raw)) {
        throw Object.assign(new Error("Avatar URL not loadable"), { status: 400, code: "AVATAR_URL_INVALID" });
    }
    const res = await fetch(raw, {
        headers: { Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8" },
        redirect: "follow",
    });
    if (!res.ok) {
        throw Object.assign(new Error(`Avatar upstream ${res.status}`), { status: 404, code: "AVATAR_UPSTREAM_FAILED" });
    }
    const mimeType = String(res.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
    if (!mimeType.startsWith("image/")) {
        throw Object.assign(new Error("Not an image"), { status: 502, code: "AVATAR_NOT_IMAGE" });
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    if (!buffer.length) {
        throw Object.assign(new Error("Empty avatar"), { status: 404, code: "AVATAR_NOT_FOUND" });
    }
    return { buffer, mimeType };
}

function existingPhoto(conv = {}) {
    const url = conv.customerPhotoUrl || conv.avatarUrl || conv.photoURL;
    return url ? String(url).trim() : null;
}

/**
 * @param {object} conv — inbox row or customer/conversation patch context
 */
export async function resolveConsumerPhotoUrl(conv = {}) {
    const cached = existingPhoto(conv);
    if (cached) return cached;

    const uid = sarahAppUidFromConversation(conv);
    if (!uid) return null;
    return resolveConsumerPhotoUrlForUid(uid);
}

/**
 * Public profile photo for a Sarah App consumer uid (reviews, gallery comments, etc.).
 * @param {string} uid
 */
export async function resolveConsumerPhotoUrlForUid(uid) {
    if (!uid) return null;
    try {
        const [consumer, visual, authPhoto] = await Promise.all([
            getConsumerProfile(uid),
            getGlobalUserVisualFields(uid),
            getAuthPhotoUrl(uid),
        ]);
        return (
            visual?.photoURL ||
            consumer?.photoURL ||
            consumer?.photoUrl ||
            authPhoto ||
            null
        );
    } catch {
        return null;
    }
}