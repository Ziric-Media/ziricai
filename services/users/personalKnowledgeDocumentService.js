/**
 * PSP-02 Phase B — My Knowledge document uploads, extraction, and retrieval.
 */
import { randomUUID, createHmac } from "node:crypto";
import admin from "firebase-admin";
import { getConfiguredStorageBackend } from "../storage/storageAdapter.js";
import { hasAdminCredentials } from "../database/firestoreAdmin.js";
import { getFirebaseProjectId } from "../../js/firebase-config.js";
import {
    getDoc,
    setDoc,
    getDocs,
    query,
    queryLimit,
    personalKnowledgeDocumentRef,
    personalKnowledgeDocumentsCollectionRef,
    serverTimestamp,
    useAdminBackend,
} from "../database/firestoreClient.js";

const UPLOAD_TTL_MS = 20 * 60 * 1000;
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 120_000;
const PREVIEW_CHARS = 480;

/** @type {Map<string, object>} */
const pendingUploads = new Map();
/** @type {Map<string, object>} memory docs */
const memoryDocs = new Map();

function memoryDocKey(uid, docId) {
    return `${uid}:${docId}`;
}

function signingSecret() {
    return String(process.env.PERSONAL_KNOWLEDGE_SIGNING_SECRET || process.env.CHAT_MEDIA_SIGNING_SECRET || "pkdoc-dev-secret");
}

function signUploadToken(uploadId, uid, expiresAt) {
    return createHmac("sha256", signingSecret()).update(`${uploadId}:${uid}:${expiresAt}`).digest("hex");
}

function apiBaseUrl() {
    return (
        String(process.env.PUBLIC_API_BASE_URL || process.env.RAILWAY_PUBLIC_DOMAIN || "").trim() ||
        "https://ziricai-production.up.railway.app"
    ).replace(/\/$/, "");
}

function normalizeDocRow(row) {
    if (!row) return null;
    return {
        docId: row.docId,
        uid: row.uid,
        fileName: row.fileName || "",
        mimeType: row.mimeType || "application/octet-stream",
        byteLength: Number(row.byteLength) || 0,
        sectionKey: row.sectionKey || null,
        sarahMayUse: row.sarahMayUse !== false,
        status: row.status || "pending",
        textPreview: row.textPreview || "",
        extractedChars: Number(row.extractedChars) || 0,
        errorMessage: row.errorMessage || null,
        storagePath: row.storagePath || null,
        createdAt: row.createdAt || null,
        updatedAt: row.updatedAt || null,
        indexedAt: row.indexedAt || null,
    };
}

const INDEXABLE = new Set([
    "text/plain",
    "text/markdown",
    "text/csv",
    "application/json",
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
]);

async function extractTextFromBuffer(buffer, mimeType, fileName = "") {
    const mime = String(mimeType || "").toLowerCase();
    const name = String(fileName || "").toLowerCase();
    if (mime.startsWith("text/") || mime === "application/json") {
        return String(buffer.toString("utf8") || "").slice(0, MAX_EXTRACTED_CHARS);
    }
    if (mime === "application/pdf" || name.endsWith(".pdf")) {
        const { default: pdfParse } = await import("pdf-parse");
        const parsed = await pdfParse(buffer);
        return String(parsed?.text || "").slice(0, MAX_EXTRACTED_CHARS);
    }
    if (
        mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        name.endsWith(".docx")
    ) {
        const mammoth = await import("mammoth");
        const result = await mammoth.extractRawText({ buffer });
        return String(result?.value || "").slice(0, MAX_EXTRACTED_CHARS);
    }
    if (mime === "application/msword" || name.endsWith(".doc")) {
        return null;
    }
    return null;
}

async function persistBytesToStorage(uid, docId, buffer, mimeType) {
    if (!hasAdminCredentials() || !buffer?.length) return null;
    const projectId = getFirebaseProjectId();
    const bucketName =
        String(process.env.FIREBASE_STORAGE_BUCKET || "").trim() || `${projectId}.firebasestorage.app`;
    const bucket = admin.storage().bucket(bucketName);
    const token = randomUUID();
    const objectPath = `personalKnowledge/${uid}/documents/${docId}`;
    const file = bucket.file(objectPath);
    await file.save(buffer, {
        metadata: {
            contentType: mimeType,
            metadata: { firebaseStorageDownloadTokens: token },
        },
    });
    const encoded = encodeURIComponent(objectPath);
    const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encoded}?alt=media&token=${token}`;
    return { storagePath: objectPath, downloadUrl };
}

async function saveDocumentRecord(uid, doc) {
    const row = { ...doc, uid };
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        memoryDocs.set(memoryDocKey(uid, doc.docId), row);
        return normalizeDocRow(row);
    }
    await setDoc(
        personalKnowledgeDocumentRef(uid, doc.docId),
        {
            ...row,
            updatedAt: serverTimestamp(),
            createdAt: doc.createdAt ? doc.createdAt : serverTimestamp(),
        },
        { merge: true }
    );
    const snap = await getDoc(personalKnowledgeDocumentRef(uid, doc.docId));
    return normalizeDocRow(snap.exists() ? { docId: doc.docId, ...snap.data() } : row);
}

async function loadDocumentRecord(uid, docId) {
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        return normalizeDocRow(memoryDocs.get(memoryDocKey(uid, docId)));
    }
    const snap = await getDoc(personalKnowledgeDocumentRef(uid, docId));
    return snap.exists() ? normalizeDocRow({ docId, ...snap.data() }) : null;
}

/**
 * @param {string} uid
 * @param {{ fileName?: string, mimeType?: string, byteLength?: number, sectionKey?: string, sarahMayUse?: boolean }} input
 */
export function createPersonalKnowledgeDocumentUpload(uid, input = {}) {
    const byteLength = Number(input.byteLength || 0);
    if (byteLength > MAX_BYTES) {
        throw Object.assign(new Error("File exceeds 8MB limit"), { status: 400, code: "FILE_TOO_LARGE" });
    }
    const mimeType = String(input.mimeType || "application/octet-stream").slice(0, 120);
    const uploadId = `pkdoc_${randomUUID()}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
    const expiresAt = new Date(Date.now() + UPLOAD_TTL_MS).toISOString();
    const token = signUploadToken(uploadId, uid, expiresAt);
    const uploadUrl = `${apiBaseUrl()}/api/personal-knowledge/documents/uploads/${encodeURIComponent(uploadId)}?token=${token}`;
    const record = {
        uploadId,
        uid,
        mimeType,
        fileName: input.fileName ? String(input.fileName).slice(0, 200) : "document",
        byteLength: byteLength || null,
        sectionKey: input.sectionKey ? String(input.sectionKey).slice(0, 80) : null,
        sarahMayUse: input.sarahMayUse !== false,
        expiresAt,
        token,
        status: "pending",
        createdAt: new Date().toISOString(),
    };
    pendingUploads.set(uploadId, record);
    return { uploadId, uploadUrl, expiresAt, mimeType, maxBytes: MAX_BYTES, token };
}

/**
 * @param {string} uid
 * @param {string} uploadId
 * @param {string} token
 * @param {Buffer} body
 */
export async function completePersonalKnowledgeDocumentUpload(uid, uploadId, token, body) {
    const record = pendingUploads.get(uploadId);
    if (!record) {
        throw Object.assign(new Error("Upload not found"), { status: 404, code: "UPLOAD_NOT_FOUND" });
    }
    if (record.uid !== uid) {
        throw Object.assign(new Error("Forbidden"), { status: 403, code: "UPLOAD_FORBIDDEN" });
    }
    if (record.token !== token) {
        throw Object.assign(new Error("Invalid upload token"), { status: 403, code: "UPLOAD_TOKEN_INVALID" });
    }
    if (new Date(record.expiresAt).getTime() < Date.now()) {
        throw Object.assign(new Error("Upload token expired"), { status: 410, code: "UPLOAD_EXPIRED" });
    }
    const size = body?.length || 0;
    if (!size) {
        throw Object.assign(new Error("Empty file"), { status: 400, code: "FILE_EMPTY" });
    }
    if (size > MAX_BYTES) {
        throw Object.assign(new Error("File exceeds 8MB limit"), { status: 400, code: "FILE_TOO_LARGE" });
    }

    const docId = randomUUID();
    const now = new Date().toISOString();
    let status = "processing";
    let extractedText = "";
    let errorMessage = null;

    try {
        if (INDEXABLE.has(record.mimeType) || record.fileName?.match(/\.(txt|md|csv|pdf|docx)$/i)) {
            extractedText = (await extractTextFromBuffer(body, record.mimeType, record.fileName)) || "";
            status = extractedText.trim() ? "ready" : "unsupported";
            if (!extractedText.trim()) {
                errorMessage = "Could not extract readable text from this file type yet.";
            }
        } else {
            status = "unsupported";
            errorMessage = "This file type is stored but not indexed yet. Use PDF, Word, or plain text for Sarah search.";
        }
    } catch (err) {
        status = "failed";
        errorMessage = err?.message || "Indexing failed";
    }

    let storagePath = null;
    try {
        const stored = await persistBytesToStorage(uid, docId, body, record.mimeType);
        storagePath = stored?.storagePath || null;
    } catch (err) {
        console.warn("[personalKnowledge] storage upload:", err?.message || err);
    }

    const doc = {
        docId,
        fileName: record.fileName,
        mimeType: record.mimeType,
        byteLength: size,
        sectionKey: record.sectionKey,
        sarahMayUse: record.sarahMayUse !== false,
        status,
        extractedText: extractedText.slice(0, MAX_EXTRACTED_CHARS),
        textPreview: extractedText.replace(/\s+/g, " ").trim().slice(0, PREVIEW_CHARS),
        extractedChars: extractedText.length,
        errorMessage,
        storagePath,
        createdAt: now,
        updatedAt: now,
        indexedAt: status === "ready" ? now : null,
    };

    const saved = await saveDocumentRecord(uid, doc);
    pendingUploads.delete(uploadId);
    return saved;
}

export async function listPersonalKnowledgeDocuments(uid, { limit = 50 } = {}) {
    const cap = Math.min(Math.max(Number(limit) || 50, 1), 100);
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        const rows = [];
        for (const [key, row] of memoryDocs) {
            if (!key.startsWith(`${uid}:`)) continue;
            rows.push(normalizeDocRow(row));
        }
        return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, cap);
    }
    const col = personalKnowledgeDocumentsCollectionRef(uid);
    const snap = await getDocs(query(col, queryLimit(Math.min(cap * 3, 100))));
    return snap.docs
        .map((d) => normalizeDocRow({ docId: d.id, ...d.data() }))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, cap);
}

export async function getPersonalKnowledgeDocument(uid, docId) {
    return loadDocumentRecord(uid, String(docId || "").trim());
}

export async function readPersonalKnowledgeDocumentText(uid, docId) {
    const doc = await getPersonalKnowledgeDocument(uid, docId);
    if (!doc) {
        return { doc: null, authorized: false, message: "Document not found." };
    }
    if (!doc.sarahMayUse) {
        return {
            doc,
            authorized: false,
            message: `“${doc.fileName}” is saved, but Sarah may not use it yet. Turn **Sarah may use** on for this upload in My Knowledge.`,
        };
    }
    if (doc.status === "processing") {
        return { doc, authorized: true, message: `“${doc.fileName}” is still processing. Try again in a moment.` };
    }
    if (doc.status === "failed") {
        return {
            doc,
            authorized: true,
            message: `Indexing failed for “${doc.fileName}”: ${doc.errorMessage || "unknown error"}.`,
        };
    }
    if (doc.status === "unsupported" || !doc.extractedChars) {
        return {
            doc,
            authorized: true,
            message: `“${doc.fileName}” is stored but has no searchable text yet. ${doc.errorMessage || ""}`.trim(),
        };
    }
    let full = "";
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        full = memoryDocs.get(memoryDocKey(uid, docId))?.extractedText || "";
    } else {
        const snap = await getDoc(personalKnowledgeDocumentRef(uid, docId));
        full = snap.exists() ? String(snap.data()?.extractedText || "") : "";
    }
    const text = String(full || doc.textPreview || "").trim();
    return {
        doc,
        authorized: true,
        text,
        message: text ? `[${doc.fileName}]\n${text.slice(0, 12_000)}` : doc.textPreview,
    };
}

export async function searchKnowledgeDocuments(uid, queryStr, { limit = 6 } = {}) {
    const q = String(queryStr || "").trim().toLowerCase();
    const words = q.split(/\s+/).filter((w) => w.length >= 2);
    const docs = await listPersonalKnowledgeDocuments(uid, { limit: 100 });
    const matches = [];
    for (const doc of docs) {
        if (!doc.sarahMayUse || doc.status !== "ready") continue;
        let extra = "";
        if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
            extra = memoryDocs.get(memoryDocKey(uid, doc.docId))?.extractedText || "";
        } else {
            const snap = await getDoc(personalKnowledgeDocumentRef(uid, doc.docId));
            extra = snap.exists() ? String(snap.data()?.extractedText || "") : "";
        }
        const hay = `${doc.fileName} ${doc.textPreview} ${extra}`.toLowerCase();
        let score = 0;
        if (q && hay.includes(q)) score += 4;
        for (const w of words) {
            if (hay.includes(w)) score += 1;
        }
        if (score <= 0) continue;
        matches.push({
            docId: doc.docId,
            fileName: doc.fileName,
            status: doc.status,
            snippet: doc.textPreview.slice(0, 320),
            score,
        });
    }
    matches.sort((a, b) => b.score - a.score);
    return { matches: matches.slice(0, Math.min(limit, 12)), query: q };
}