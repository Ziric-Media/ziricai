/**
 * MK-02 — My Knowledge document processing jobs (extract, store, chunk).
 */
import { randomUUID } from "node:crypto";
import { getConfiguredStorageBackend } from "../storage/storageAdapter.js";
import {
    getDoc,
    setDoc,
    deleteDoc,
    personalKnowledgeProcessingJobRef,
    serverTimestamp,
    useAdminBackend,
} from "../database/firestoreClient.js";
import {
    extractTextFromDocumentBuffer,
    persistPersonalKnowledgeBytes,
    loadPersonalKnowledgeDocumentRow,
    savePersonalKnowledgeDocumentRow,
    rememberPersonalKnowledgeBytes,
    loadPersonalKnowledgeBytes,
    forgetPersonalKnowledgeBytes,
    PERSONAL_KNOWLEDGE_INDEXABLE_MIMES,
} from "./personalKnowledgeDocumentPipeline.js";
import { indexPersonalKnowledgeDocumentChunks } from "./personalKnowledgeChunkService.js";

const MAX_ATTEMPTS = Math.min(Math.max(Number(process.env.MK_PROCESSING_MAX_ATTEMPTS) || 3, 1), 8);

/** @type {Map<string, object>} */
const memoryJobs = new Map();

function jobKey(uid, jobId) {
    return `${uid}:${jobId}`;
}

function normalizeJob(row) {
    if (!row) return null;
    return {
        jobId: row.jobId,
        uid: row.uid,
        docId: row.docId,
        status: row.status || "queued",
        attempts: Number(row.attempts) || 0,
        maxAttempts: Number(row.maxAttempts) || MAX_ATTEMPTS,
        lastError: row.lastError || null,
        createdAt: row.createdAt || null,
        updatedAt: row.updatedAt || null,
        completedAt: row.completedAt || null,
    };
}

async function saveJob(uid, job) {
    const row = { ...job, uid, jobId: job.jobId };
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        memoryJobs.set(jobKey(uid, job.jobId), row);
        return normalizeJob(row);
    }
    await setDoc(
        personalKnowledgeProcessingJobRef(uid, job.jobId),
        {
            ...row,
            updatedAt: serverTimestamp(),
            createdAt: job.createdAt ? job.createdAt : serverTimestamp(),
        },
        { merge: true }
    );
    const snap = await getDoc(personalKnowledgeProcessingJobRef(uid, job.jobId));
    return snap.exists() ? normalizeJob({ jobId: job.jobId, ...snap.data() }) : normalizeJob(row);
}

export async function createPersonalKnowledgeProcessingJob(uid, docId, meta = {}) {
    const jobId = `mkjob_${randomUUID()}`.replace(/-/g, "").slice(0, 28);
    const now = new Date().toISOString();
    const job = {
        jobId,
        uid,
        docId,
        status: "queued",
        attempts: 0,
        maxAttempts: MAX_ATTEMPTS,
        lastError: null,
        fileName: meta.fileName || "",
        mimeType: meta.mimeType || "",
        createdAt: now,
        updatedAt: now,
        completedAt: null,
    };
    return saveJob(uid, job);
}

export async function getPersonalKnowledgeProcessingJob(uid, jobId) {
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        return normalizeJob(memoryJobs.get(jobKey(uid, jobId)));
    }
    const snap = await getDoc(personalKnowledgeProcessingJobRef(uid, jobId));
    return snap.exists() ? normalizeJob({ jobId, ...snap.data() }) : null;
}

export async function deletePersonalKnowledgeProcessingJob(uid, jobId) {
    const id = String(jobId || "").trim();
    if (!id) return { deleted: false };
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        memoryJobs.delete(jobKey(uid, id));
        return { deleted: true, jobId: id };
    }
    await deleteDoc(personalKnowledgeProcessingJobRef(uid, id));
    return { deleted: true, jobId: id };
}

export async function getPersonalKnowledgeProcessingJobForDoc(uid, docId) {
    const doc = await loadPersonalKnowledgeDocumentRow(uid, docId);
    if (!doc?.processingJobId) return null;
    return getPersonalKnowledgeProcessingJob(uid, doc.processingJobId);
}

/**
 * Run extract → storage → chunk for one document; updates doc + job rows.
 */
export async function runPersonalKnowledgeDocumentProcessing(uid, docId, body, meta = {}) {
    const doc = await loadPersonalKnowledgeDocumentRow(uid, docId);
    if (!doc) {
        throw Object.assign(new Error("Document not found"), { status: 404, code: "DOCUMENT_NOT_FOUND" });
    }
    let job = doc.processingJobId
        ? await getPersonalKnowledgeProcessingJob(uid, doc.processingJobId)
        : await createPersonalKnowledgeProcessingJob(uid, docId, meta);
    if (!job) {
        job = await createPersonalKnowledgeProcessingJob(uid, docId, meta);
    }

    const attempts = (job.attempts || 0) + 1;
    if (attempts > (job.maxAttempts || MAX_ATTEMPTS)) {
        throw Object.assign(new Error("Max processing attempts reached"), { status: 409, code: "PROCESSING_MAX_ATTEMPTS" });
    }

    job = await saveJob(uid, {
        ...job,
        status: "running",
        attempts,
        lastError: null,
        updatedAt: new Date().toISOString(),
    });

    const mimeType = meta.mimeType || doc.mimeType;
    const fileName = meta.fileName || doc.fileName;
    const now = new Date().toISOString();
    let status = "processing";
    let extractedText = "";
    let errorMessage = null;

    try {
        const indexable =
            PERSONAL_KNOWLEDGE_INDEXABLE_MIMES.has(String(mimeType).toLowerCase()) ||
            fileName?.match(/\.(txt|md|csv|pdf|docx)$/i);
        if (indexable) {
            extractedText = (await extractTextFromDocumentBuffer(body, mimeType, fileName)) || "";
            status = extractedText.trim() ? "ready" : "unsupported";
            if (!extractedText.trim()) {
                errorMessage = "Could not extract readable text from this file type yet.";
            }
        } else {
            status = "unsupported";
            errorMessage =
                "This file type is stored but not indexed yet. Use PDF, Word, or plain text for Sarah search.";
        }
    } catch (err) {
        status = "failed";
        errorMessage = err?.message || "Indexing failed";
    }

    let storagePath = doc.storagePath || null;
    if (body?.length && !storagePath) {
        try {
            const stored = await persistPersonalKnowledgeBytes(uid, docId, body, mimeType);
            storagePath = stored?.storagePath || storagePath;
        } catch (err) {
            console.warn("[personalKnowledge] storage upload:", err?.message || err);
        }
    }

    let chunkCount = 0;
    if (status === "ready" && extractedText.trim()) {
        try {
            const idx = await indexPersonalKnowledgeDocumentChunks(uid, docId, extractedText);
            chunkCount = idx.chunkCount || 0;
        } catch (err) {
            console.warn("[personalKnowledge] chunk index:", err?.message || err);
            status = "failed";
            errorMessage = err?.message || "Chunk indexing failed";
        }
    }

    const maxA = job.maxAttempts || MAX_ATTEMPTS;
    const terminalFail = status === "failed" && attempts >= maxA;
    const jobStatus = status === "ready" || status === "unsupported" ? "succeeded" : terminalFail ? "failed" : "failed";

    if (status === "ready") {
        forgetPersonalKnowledgeBytes(uid, docId);
    } else if (body?.length) {
        rememberPersonalKnowledgeBytes(uid, docId, body);
    }

    const updatedDoc = {
        ...doc,
        status: status === "failed" && !terminalFail ? "processing" : status === "failed" ? "failed" : status,
        extractedText: extractedText.slice(0, 120_000),
        textPreview: extractedText.replace(/\s+/g, " ").trim().slice(0, 480),
        extractedChars: extractedText.length,
        chunkCount,
        errorMessage,
        storagePath,
        processingAttempts: attempts,
        processingJobId: job.jobId,
        updatedAt: now,
        indexedAt: status === "ready" ? now : doc.indexedAt || null,
    };

    await savePersonalKnowledgeDocumentRow(uid, updatedDoc);

    if (status === "ready" && doc.status !== "ready") {
        try {
            const { publishPersonalActivityEvent } = await import("../sarah/ste/personalSarahActivityService.js");
            await publishPersonalActivityEvent({
                uid,
                source: "my_knowledge",
                eventType: "document.indexed",
                entityType: "document",
                entityId: docId,
                summary: `Document indexed: ${updatedDoc.fileName || docId}`,
                status: "succeeded",
                idempotencyKey: `my_knowledge:${docId}:indexed`,
            });
        } catch {
            /* ignore */
        }
    } else if (terminalFail && doc.status !== "failed") {
        try {
            const { publishPersonalActivityEvent } = await import("../sarah/ste/personalSarahActivityService.js");
            await publishPersonalActivityEvent({
                uid,
                source: "my_knowledge",
                eventType: "document.processing_failed",
                entityType: "document",
                entityId: docId,
                summary: `Document processing failed: ${updatedDoc.fileName || docId}`,
                status: "failed",
                idempotencyKey: `my_knowledge:${docId}:failed:${attempts}`,
            });
        } catch {
            /* ignore */
        }
    }

    await saveJob(uid, {
        ...job,
        status: jobStatus,
        lastError: errorMessage,
        updatedAt: now,
        completedAt: jobStatus === "succeeded" || terminalFail ? now : null,
    });

    return { document: updatedDoc, job: await getPersonalKnowledgeProcessingJob(uid, job.jobId) };
}

export async function retryPersonalKnowledgeDocumentProcessing(uid, docId) {
    const doc = await loadPersonalKnowledgeDocumentRow(uid, docId);
    if (!doc) {
        throw Object.assign(new Error("Document not found"), { status: 404, code: "DOCUMENT_NOT_FOUND" });
    }
    if (doc.status === "ready") {
        return { document: doc, job: await getPersonalKnowledgeProcessingJobForDoc(uid, docId) };
    }
    let body = await loadPersonalKnowledgeBytes(uid, docId);
    if (!body?.length) {
        throw Object.assign(new Error("Original file not available for retry"), {
            status: 410,
            code: "RETRY_BYTES_UNAVAILABLE",
        });
    }
    return runPersonalKnowledgeDocumentProcessing(uid, docId, body, {
        mimeType: doc.mimeType,
        fileName: doc.fileName,
    });
}

export function clearPersonalKnowledgeProcessingForTests() {
    memoryJobs.clear();
}