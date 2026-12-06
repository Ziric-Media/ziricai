/**
 * PSP-02 Phase B + MK-02 — My Knowledge document uploads and metadata API.
 */
import { randomUUID, createHmac } from "node:crypto";
import {
    getDoc,
    getDocs,
    query,
    queryLimit,
    deleteDoc,
    personalKnowledgeDocumentRef,
    personalKnowledgeDocumentsCollectionRef,
    useAdminBackend,
} from "../database/firestoreClient.js";
import { getConfiguredStorageBackend } from "../storage/storageAdapter.js";
import { hasAdminCredentials } from "../database/firestoreAdmin.js";
import { getFirebaseProjectId } from "../../js/firebase-config.js";
import admin from "firebase-admin";
import { searchPersonalKnowledgeChunks, purgePersonalKnowledgeDocumentChunks } from "./personalKnowledgeChunkService.js";
import {
    loadPersonalKnowledgeDocumentRow,
    savePersonalKnowledgeDocumentRow,
    normalizePersonalKnowledgeDocRow,
    memoryKnowledgeDocs,
    rememberPersonalKnowledgeBytes,
    forgetPersonalKnowledgeBytes,
} from "./personalKnowledgeDocumentPipeline.js";
import {
    createPersonalKnowledgeProcessingJob,
    runPersonalKnowledgeDocumentProcessing,
    retryPersonalKnowledgeDocumentProcessing,
    getPersonalKnowledgeProcessingJobForDoc,
} from "./personalKnowledgeProcessingService.js";

const UPLOAD_TTL_MS = 20 * 60 * 1000;
const MAX_BYTES = 8 * 1024 * 1024;
const PREVIEW_CHARS = 480;

/** @type {Map<string, object>} */
const pendingUploads = new Map();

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
    return normalizePersonalKnowledgeDocRow(row);
}

async function loadDocumentRecord(uid, docId) {
    return loadPersonalKnowledgeDocumentRow(uid, docId);
}

async function saveDocumentRecord(uid, doc) {
    return savePersonalKnowledgeDocumentRow(uid, doc);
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
    const job = await createPersonalKnowledgeProcessingJob(uid, docId, {
        fileName: record.fileName,
        mimeType: record.mimeType,
    });

    const shell = {
        docId,
        fileName: record.fileName,
        mimeType: record.mimeType,
        byteLength: size,
        sectionKey: record.sectionKey,
        sarahMayUse: record.sarahMayUse !== false,
        status: "processing",
        textPreview: "",
        extractedChars: 0,
        chunkCount: 0,
        errorMessage: null,
        storagePath: null,
        processingJobId: job.jobId,
        processingAttempts: 0,
        createdAt: now,
        updatedAt: now,
        indexedAt: null,
    };
    await saveDocumentRecord(uid, shell);
    rememberPersonalKnowledgeBytes(uid, docId, body);

    const { document } = await runPersonalKnowledgeDocumentProcessing(uid, docId, body, {
        fileName: record.fileName,
        mimeType: record.mimeType,
    });

    pendingUploads.delete(uploadId);
    return document;
}

export { retryPersonalKnowledgeDocumentProcessing, getPersonalKnowledgeProcessingJobForDoc };

export async function patchPersonalKnowledgeDocument(uid, docId, patch = {}) {
    const id = String(docId || "").trim();
    if (!id) {
        throw Object.assign(new Error("Document id required"), { status: 400, code: "DOC_ID_REQUIRED" });
    }
    const current = await loadDocumentRecord(uid, id);
    if (!current) {
        throw Object.assign(new Error("Document not found"), { status: 404, code: "DOCUMENT_NOT_FOUND" });
    }
    if (patch.sarahMayUse === undefined) {
        throw Object.assign(new Error("No fields to update"), { status: 400, code: "PATCH_EMPTY" });
    }
    const next = { ...current, sarahMayUse: Boolean(patch.sarahMayUse), updatedAt: new Date().toISOString() };
    return saveDocumentRecord(uid, next);
}

export async function listPersonalKnowledgeDocuments(uid, { limit = 50 } = {}) {
    const cap = Math.min(Math.max(Number(limit) || 50, 1), 100);
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        const rows = [];
        for (const [key, row] of memoryKnowledgeDocs) {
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

/**
 * MK-09 — delete document metadata, chunks, in-memory bytes, and Storage object when present.
 */
export async function deletePersonalKnowledgeDocument(uid, docId) {
    const id = String(docId || "").trim();
    if (!id) throw Object.assign(new Error("Document id required"), { status: 400, code: "DOC_ID_REQUIRED" });
    const doc = await loadDocumentRecord(uid, id);
    if (!doc) throw Object.assign(new Error("Document not found"), { status: 404, code: "DOCUMENT_NOT_FOUND" });
    if (String(doc.uid || uid) !== String(uid)) {
        throw Object.assign(new Error("Forbidden"), { status: 403, code: "DOCUMENT_FORBIDDEN" });
    }

    await purgePersonalKnowledgeDocumentChunks(uid, id);
    forgetPersonalKnowledgeBytes(uid, id);

    if (doc.processingJobId) {
        try {
            const { deletePersonalKnowledgeProcessingJob } = await import("./personalKnowledgeProcessingService.js");
            await deletePersonalKnowledgeProcessingJob(uid, doc.processingJobId);
        } catch (err) {
            console.warn("[personalKnowledge] delete processing job:", err?.message || err);
        }
    }

    if (doc.storagePath && hasAdminCredentials()) {
        try {
            const projectId = getFirebaseProjectId();
            const bucketName =
                String(process.env.FIREBASE_STORAGE_BUCKET || "").trim() || `${projectId}.firebasestorage.app`;
            await admin.storage().bucket(bucketName).file(doc.storagePath).delete({ ignoreNotFound: true });
        } catch (err) {
            console.warn("[personalKnowledge] storage delete:", err?.message || err);
        }
    }

    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        memoryKnowledgeDocs.delete(memoryDocKey(uid, id));
    } else {
        await deleteDoc(personalKnowledgeDocumentRef(uid, id));
    }

    return { deleted: true, docId: id, fileName: doc.fileName || null };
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
        full = memoryKnowledgeDocs.get(memoryDocKey(uid, docId))?.extractedText || "";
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

export async function searchKnowledgeDocuments(uid, queryStr, { limit = 6, docIds = null } = {}) {
    const q = String(queryStr || "").trim().toLowerCase();
    const words = q.split(/\s+/).filter((w) => w.length >= 2);
    const docs = await listPersonalKnowledgeDocuments(uid, { limit: 100 });
    const allow = Array.isArray(docIds) && docIds.length ? new Set(docIds.map(String)) : null;
    const eligible = docs.filter(
        (d) => d.sarahMayUse && d.status === "ready" && (!allow || allow.has(String(d.docId)))
    );
    const eligibleDocIds = eligible.map((d) => d.docId);
    const byId = new Map(eligible.map((d) => [d.docId, d]));

    const chunkHits = eligibleDocIds.length
        ? await searchPersonalKnowledgeChunks(uid, queryStr, { docIds: eligibleDocIds, limit: Math.min(limit, 12) })
        : { matches: [] };

    const matches = [];
    const seen = new Set();
    for (const hit of chunkHits.matches) {
        const doc = byId.get(hit.docId);
        if (!doc || seen.has(hit.docId)) continue;
        seen.add(hit.docId);
        matches.push({
            docId: doc.docId,
            fileName: doc.fileName,
            status: doc.status,
            chunkIndex: hit.chunkIndex ?? null,
            snippet: hit.snippet || doc.textPreview.slice(0, 320),
            score: hit.score,
            matchKind: "chunk",
        });
    }

    for (const doc of eligible) {
        if (seen.has(doc.docId)) continue;
        let extra = "";
        if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
            extra = memoryKnowledgeDocs.get(memoryDocKey(uid, doc.docId))?.extractedText || "";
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
            matchKind: "keyword",
        });
    }
    matches.sort((a, b) => b.score - a.score);
    return { matches: matches.slice(0, Math.min(limit, 12)), query: q };
}