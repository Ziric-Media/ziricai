/**
 * MK-02 — shared document bytes, extraction, and persistence helpers.
 */
import { randomUUID } from "node:crypto";
import admin from "firebase-admin";
import { getConfiguredStorageBackend } from "../storage/storageAdapter.js";
import { hasAdminCredentials } from "../database/firestoreAdmin.js";
import { getFirebaseProjectId } from "../../js/firebase-config.js";
import {
    getDoc,
    setDoc,
    personalKnowledgeDocumentRef,
    serverTimestamp,
    useAdminBackend,
} from "../database/firestoreClient.js";

export const MAX_EXTRACTED_CHARS = 120_000;

export const PERSONAL_KNOWLEDGE_INDEXABLE_MIMES = new Set([
    "text/plain",
    "text/markdown",
    "text/csv",
    "application/json",
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
]);

/** @type {Map<string, Buffer>} */
const memoryDocBytes = new Map();

function bytesKey(uid, docId) {
    return `${uid}:${docId}`;
}

export function rememberPersonalKnowledgeBytes(uid, docId, buffer) {
    if (buffer?.length) memoryDocBytes.set(bytesKey(uid, docId), Buffer.from(buffer));
}

export function forgetPersonalKnowledgeBytes(uid, docId) {
    memoryDocBytes.delete(bytesKey(uid, docId));
}

export async function loadPersonalKnowledgeBytes(uid, docId) {
    const mem = memoryDocBytes.get(bytesKey(uid, docId));
    if (mem?.length) return mem;
    const doc = await loadPersonalKnowledgeDocumentRow(uid, docId);
    if (!doc?.storagePath || !hasAdminCredentials()) return null;
    try {
        const projectId = getFirebaseProjectId();
        const bucketName =
            String(process.env.FIREBASE_STORAGE_BUCKET || "").trim() || `${projectId}.firebasestorage.app`;
        const bucket = admin.storage().bucket(bucketName);
        const [buf] = await bucket.file(doc.storagePath).download();
        return Buffer.from(buf);
    } catch (err) {
        console.warn("[personalKnowledge] storage download:", err?.message || err);
        return null;
    }
}

export async function extractTextFromDocumentBuffer(buffer, mimeType, fileName = "") {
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

export async function persistPersonalKnowledgeBytes(uid, docId, buffer, mimeType) {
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
    return { storagePath: objectPath };
}

/** @type {Map<string, object>} — also used by document service list/get */
export const memoryKnowledgeDocs = new Map();

function memoryDocKey(uid, docId) {
    return `${uid}:${docId}`;
}

export function normalizePersonalKnowledgeDocRow(row) {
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
        processingJobId: row.processingJobId || null,
        processingAttempts: Number(row.processingAttempts) || 0,
        createdAt: row.createdAt || null,
        updatedAt: row.updatedAt || null,
        indexedAt: row.indexedAt || null,
        chunkCount: Number(row.chunkCount) || 0,
    };
}

export async function savePersonalKnowledgeDocumentRow(uid, doc) {
    const row = { ...doc, uid };
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        memoryKnowledgeDocs.set(memoryDocKey(uid, doc.docId), row);
        return normalizePersonalKnowledgeDocRow(row);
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
    return normalizePersonalKnowledgeDocRow(snap.exists() ? { docId: doc.docId, ...snap.data() } : row);
}

export async function loadPersonalKnowledgeDocumentRow(uid, docId) {
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        return normalizePersonalKnowledgeDocRow(memoryKnowledgeDocs.get(memoryDocKey(uid, docId)));
    }
    const snap = await getDoc(personalKnowledgeDocumentRef(uid, docId));
    return snap.exists() ? normalizePersonalKnowledgeDocRow({ docId, ...snap.data() }) : null;
}

export function clearPersonalKnowledgeDocumentPipelineForTests() {
    memoryDocBytes.clear();
    memoryKnowledgeDocs.clear();
}