/**
 * SDP-01 — Personal Sarah PDF deliverables: metadata (Firestore) + bytes (Storage or memory).
 */
import { randomUUID, createHash } from "node:crypto";
import { PERSONAL_SARAH_COLLECTIONS } from "../database/schema.js";
import {
    personalSarahDocRef,
    personalSarahCollectionRef,
    getDoc,
    setDoc,
    getDocs,
    query,
    queryOrderBy,
    queryLimit,
    useAdminBackend,
} from "../database/firestoreClient.js";
import { hasAdminCredentials } from "../database/firestoreAdmin.js";
import { getFirebaseProjectId } from "../../js/firebase-config.js";
import admin from "firebase-admin";
import { renderMarkdownDocumentPdf } from "../sarah/document/sdpPdfRenderer.js";
import { resolveSdpDocumentTemplate } from "../sarah/document/sdpDocumentTemplates.js";
import { countPdfPages, formatPdfByteLength } from "../sarah/document/sdpPdfMetrics.js";
import { planResearchDocument, normalizeResearchSources } from "../sarah/document/sdpResearchDocumentPlanner.js";

const MAX_MARKDOWN_CHARS = 120_000;
const MAX_PDF_BYTES = 12 * 1024 * 1024;
const LIST_CAP = 50;

/** @type {Map<string, Buffer>} */
const memoryDeliverableBytes = new Map();

function memoryKey(uid, deliverableId) {
    return `${uid}:${deliverableId}`;
}

function apiBaseUrl() {
    return (
        String(process.env.PUBLIC_API_BASE_URL || process.env.RAILWAY_PUBLIC_DOMAIN || "").trim() ||
        "https://ziricai-production.up.railway.app"
    ).replace(/\/$/, "");
}

function slugFileName(title) {
    const base = String(title || "document")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 56);
    return `${base || "sarah-document"}.pdf`;
}

function normalizeRow(docId, data) {
    if (!data) return null;
    return {
        deliverableId: docId,
        uid: data.uid,
        title: data.title || "Document",
        summary: data.summary || "",
        docType: data.docType || "report",
        format: data.format || "pdf",
        fileName: data.fileName || slugFileName(data.title),
        version: Number(data.version) || 1,
        parentDeliverableId: data.parentDeliverableId || null,
        sessionId: data.sessionId || null,
        taskId: data.taskId || null,
        byteLength: Number(data.byteLength) || 0,
        sha256: data.sha256 || null,
        storagePath: data.storagePath || null,
        status: data.status || "ready",
        sources: Array.isArray(data.sources) ? data.sources : [],
        pageCount: data.pageCount != null ? Number(data.pageCount) : null,
        templateLabel: data.templateLabel || null,
        createdAt: data.createdAt || null,
        updatedAt: data.updatedAt || null,
        researchMeta: data.researchMeta && typeof data.researchMeta === "object" ? data.researchMeta : null,
        validationWarnings: Array.isArray(data.validationWarnings) ? data.validationWarnings : [],
        markdown: typeof data.markdown === "string" ? data.markdown : "",
    };
}

function withDownloadUrls(row) {
    const downloadPath = `/api/personal-sarah/deliverables/${encodeURIComponent(row.deliverableId)}/content`;
    return {
        ...row,
        downloadPath,
        downloadUrl: `${apiBaseUrl()}${downloadPath}`,
    };
}

/**
 * API + chat card payload (page count, template family, friendly dates).
 * @param {object} row
 */
export function enrichDeliverableForClient(row) {
    if (!row) return null;
    const template = resolveSdpDocumentTemplate(row.docType);
    const pageCount = row.pageCount != null ? Number(row.pageCount) : null;
    return {
        ...row,
        templateLabel: row.templateLabel || template.label,
        pageCount,
        pagesLabel: pageCount ? `${pageCount} page${pageCount === 1 ? "" : "s"}` : null,
        fileSizeLabel: formatPdfByteLength(row.byteLength),
        createdAtDisplay: row.createdAt
            ? new Date(row.createdAt).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" })
            : null,
        sourcesLabel:
            row.researchMeta?.sourceCount != null
                ? `${row.researchMeta.sourceCount} source${row.researchMeta.sourceCount === 1 ? "" : "s"}`
                : Array.isArray(row.sources) && row.sources.length
                  ? `${row.sources.length} source${row.sources.length === 1 ? "" : "s"}`
                  : null,
    };
}

const MARKDOWN_PREVIEW_CHARS = 14_000;

function deliverableClientView(row, { includeFullMarkdown = false } = {}) {
    const base = enrichDeliverableForClient(withDownloadUrls(row));
    const md = String(row.markdown || "");
    if (md) {
        base.markdownPreview = md.slice(0, MARKDOWN_PREVIEW_CHARS);
        if (includeFullMarkdown) base.markdown = md;
    }
    base.wordDownloadPath = `/api/personal-sarah/deliverables/${encodeURIComponent(row.deliverableId)}/word`;
    return base;
}

function rowForFirestore(row) {
    const out = { ...row };
    for (const key of Object.keys(out)) {
        if (out[key] === undefined) delete out[key];
    }
    if (typeof out.markdown === "string" && out.markdown.length > 450_000) {
        out.markdown = out.markdown.slice(0, 450_000);
    }
    return out;
}

async function saveRow(uid, row) {
    const id = row.deliverableId;
    memoryDeliverableMeta.set(memoryKey(uid, id), row);
    if (useAdminBackend()) {
        try {
            await setDoc(
                personalSarahDocRef(uid, PERSONAL_SARAH_COLLECTIONS.DELIVERABLES, id),
                rowForFirestore(row),
                { merge: true }
            );
        } catch (err) {
            console.error("[sdp] deliverable Firestore save failed (bytes kept in memory)", err?.message || err);
        }
    }
}

/** @type {Map<string, object>} */
const memoryDeliverableMeta = new Map();

async function loadRow(uid, deliverableId) {
    const id = String(deliverableId || "").trim();
    if (!id) return null;
    const mem = memoryDeliverableMeta.get(memoryKey(uid, id));
    if (mem) return normalizeRow(id, mem);
    if (useAdminBackend()) {
        const snap = await getDoc(personalSarahDocRef(uid, PERSONAL_SARAH_COLLECTIONS.DELIVERABLES, id));
        if (!snap.exists()) return null;
        const row = normalizeRow(id, snap.data());
        memoryDeliverableMeta.set(memoryKey(uid, id), row);
        return row;
    }
    return null;
}

async function persistPdfBytes(uid, deliverableId, buffer) {
    if (hasAdminCredentials() && buffer?.length) {
        const projectId = getFirebaseProjectId();
        const bucketName =
            String(process.env.FIREBASE_STORAGE_BUCKET || "").trim() || `${projectId}.firebasestorage.app`;
        const objectPath = `personalSarahDeliverables/${uid}/${deliverableId}.pdf`;
        await admin.storage().bucket(bucketName).file(objectPath).save(buffer, {
            metadata: { contentType: "application/pdf" },
        });
        return objectPath;
    }
    memoryDeliverableBytes.set(memoryKey(uid, deliverableId), Buffer.from(buffer));
    return null;
}

async function readPdfBytes(uid, deliverableId, row) {
    if (memoryDeliverableBytes.has(memoryKey(uid, deliverableId))) {
        return memoryDeliverableBytes.get(memoryKey(uid, deliverableId));
    }
    if (row?.storagePath && hasAdminCredentials()) {
        const projectId = getFirebaseProjectId();
        const bucketName =
            String(process.env.FIREBASE_STORAGE_BUCKET || "").trim() || `${projectId}.firebasestorage.app`;
        const [buf] = await admin.storage().bucket(bucketName).file(row.storagePath).download();
        return buf;
    }
    return null;
}

/**
 * @param {string} uid
 * @param {object} input
 */
export async function createPersonalSarahPdfDeliverable(uid, input = {}) {
    const title = String(input.title || "Document").trim().slice(0, 200);
    let markdown = String(input.markdown || "").trim();
    const docType = String(input.docType || "report").trim().slice(0, 48);
    if (!markdown) {
        throw Object.assign(new Error("Document body (markdown) is required"), {
            status: 400,
            code: "SDP_MARKDOWN_REQUIRED",
        });
    }
    if (markdown.length > MAX_MARKDOWN_CHARS) {
        throw Object.assign(new Error("Document is too long for PDF export"), {
            status: 400,
            code: "SDP_MARKDOWN_TOO_LONG",
        });
    }

    const deliverableId = `sdp_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const now = new Date().toISOString();
    let version = 1;
    let parentDeliverableId = input.parentDeliverableId ? String(input.parentDeliverableId) : null;
    if (parentDeliverableId) {
        const parent = await loadRow(uid, parentDeliverableId);
        if (!parent || parent.uid !== uid) {
            throw Object.assign(new Error("Parent deliverable not found"), { status: 404, code: "SDP_PARENT_NOT_FOUND" });
        }
        version = (parent.version || 1) + 1;
    }

    const planned = planResearchDocument({
        docType,
        markdown,
        sources: input.sources,
        title,
    });
    if (!planned.ok) {
        throw Object.assign(
            new Error(planned.errors.join(" ") || "Research document validation failed"),
            { status: 400, code: "SDP_RESEARCH_VALIDATION", details: { errors: planned.errors, warnings: planned.warnings } }
        );
    }
    markdown = planned.markdown;
    const sources = normalizeResearchSources(planned.sources);

    const pdfBuffer = await renderMarkdownDocumentPdf({
        title,
        markdown,
        docType,
        sources,
        preparedFor: input.preparedFor,
    });
    if (pdfBuffer.length > MAX_PDF_BYTES) {
        throw Object.assign(new Error("Generated PDF exceeds size limit"), {
            status: 400,
            code: "SDP_PDF_TOO_LARGE",
        });
    }

    const sha256 = createHash("sha256").update(pdfBuffer).digest("hex");
    let storagePath = null;
    try {
        storagePath = await persistPdfBytes(uid, deliverableId, pdfBuffer);
    } catch (err) {
        console.warn("[sdp] PDF storage upload failed; serving from memory for this instance", err?.message || err);
        memoryDeliverableBytes.set(memoryKey(uid, deliverableId), Buffer.from(pdfBuffer));
    }
    const pageCount = countPdfPages(pdfBuffer);
    const template = resolveSdpDocumentTemplate(docType);

    const row = {
        deliverableId,
        uid,
        title,
        summary: String(input.summary || "").slice(0, 500),
        docType,
        format: "pdf",
        fileName: slugFileName(title),
        version,
        parentDeliverableId,
        sessionId: input.sessionId ? String(input.sessionId).slice(0, 120) : null,
        taskId: input.taskId ? String(input.taskId).slice(0, 120) : null,
        byteLength: pdfBuffer.length,
        pageCount,
        templateLabel: template.label,
        sha256,
        storagePath,
        status: "ready",
        sources,
        researchMeta: planned.meta || null,
        validationWarnings: planned.warnings || [],
        markdown,
        createdAt: now,
        updatedAt: now,
    };
    await saveRow(uid, row);

    return deliverableClientView(normalizeRow(deliverableId, row), { includeFullMarkdown: true });
}

export async function getPersonalSarahDeliverable(uid, deliverableId) {
    const row = await loadRow(uid, String(deliverableId || "").trim());
    if (!row || row.uid !== uid) return null;
    return deliverableClientView(row, { includeFullMarkdown: true });
}

export async function listPersonalSarahDeliverables(uid, { limit = 24 } = {}) {
    const cap = Math.min(Math.max(Number(limit) || 24, 1), LIST_CAP);
    if (useAdminBackend()) {
        const col = personalSarahCollectionRef(uid, PERSONAL_SARAH_COLLECTIONS.DELIVERABLES);
        const snap = await getDocs(query(col, queryOrderBy("createdAt", "desc"), queryLimit(cap)));
        return snap.docs.map((d) => {
            const row = normalizeRow(d.id, d.data());
            memoryDeliverableMeta.set(memoryKey(uid, row.deliverableId), row);
            return deliverableClientView(row);
        });
    }
    const rows = [];
    for (const [key, row] of memoryDeliverableMeta) {
        if (!key.startsWith(`${uid}:`)) continue;
        rows.push(deliverableClientView(normalizeRow(row.deliverableId, row)));
    }
    return rows
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, cap);
}

export async function readPersonalSarahDeliverablePdf(uid, deliverableId) {
    const row = await loadRow(uid, deliverableId);
    if (!row || row.uid !== uid) {
        throw Object.assign(new Error("Deliverable not found"), { status: 404, code: "SDP_DELIVERABLE_NOT_FOUND" });
    }
    if (row.status !== "ready") {
        throw Object.assign(new Error("Deliverable is not ready"), { status: 422, code: "SDP_DELIVERABLE_NOT_READY" });
    }
    const buffer = await readPdfBytes(uid, row.deliverableId, row);
    if (!buffer?.length) {
        throw Object.assign(new Error("PDF file is missing"), { status: 404, code: "SDP_PDF_MISSING" });
    }
    const sha256 = createHash("sha256").update(buffer).digest("hex");
    if (row.sha256 && row.sha256 !== sha256) {
        throw Object.assign(new Error("PDF checksum mismatch"), { status: 500, code: "SDP_PDF_CHECKSUM" });
    }
    if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
        throw Object.assign(new Error("Invalid PDF content"), { status: 500, code: "SDP_PDF_INVALID" });
    }
    return { row, buffer };
}

export async function readPersonalSarahDeliverableWord(uid, deliverableId) {
    const row = await loadRow(uid, deliverableId);
    if (!row || row.uid !== uid) {
        throw Object.assign(new Error("Deliverable not found"), { status: 404, code: "SDP_DELIVERABLE_NOT_FOUND" });
    }
    const markdown = String(row.markdown || "").trim();
    if (!markdown) {
        throw Object.assign(new Error("Document text is not available for Word export"), {
            status: 404,
            code: "SDP_MARKDOWN_MISSING",
        });
    }
    return { row, markdown };
}

export function clearPersonalSarahDeliverablesForTests() {
    memoryDeliverableBytes.clear();
    memoryDeliverableMeta.clear();
}