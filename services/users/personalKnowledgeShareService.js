/**
 * MK-08 — consent-based My Knowledge sharing to a Company Sarah on Sarah Network.
 */
import { randomUUID } from "node:crypto";
import { getConfiguredStorageBackend } from "../storage/storageAdapter.js";
import {
    personalKnowledgeShareRef,
    personalKnowledgeSharesCollectionRef,
    getDoc,
    getDocs,
    setDoc,
    query,
    queryLimit,
    serverTimestamp,
    useAdminBackend,
} from "../database/firestoreClient.js";
import { assertCompanyDiscoverableAsync } from "./businessDirectoryService.js";
import {
    createConsentGrant,
    validateConsentGrantAsync,
    revokeConsentGrant,
} from "./consentGrantService.js";
import { getKnowledgeSection, listKnowledgeSections, knowledgeSectionHasContent } from "./personalKnowledgeService.js";
import { getPersonalKnowledgeDocument, listPersonalKnowledgeDocuments } from "./personalKnowledgeDocumentService.js";
import { getAuthorizedKnowledge } from "./personalKnowledgeRetrievalService.js";

const memoryShares = new Map();

function shareKey(uid, shareId) {
    return `${uid}:${shareId}`;
}

function normalizeShareRow(row) {
    if (!row) return null;
    return {
        shareId: row.shareId || row.id,
        uid: row.uid,
        companyId: row.companyId,
        sectionKeys: Array.isArray(row.sectionKeys) ? row.sectionKeys.map(String) : [],
        docIds: Array.isArray(row.docIds) ? row.docIds.map(String) : [],
        consentGrantId: row.consentGrantId || null,
        status: row.status === "revoked" ? "revoked" : "active",
        label: row.label || "",
        createdAt: row.createdAt || null,
        updatedAt: row.updatedAt || null,
        expiresAt: row.expiresAt || null,
    };
}

async function validateShareTargets(uid, sectionKeys, docIds) {
    const keys = [...new Set((sectionKeys || []).map(String).filter(Boolean))].slice(0, 12);
    const docs = [...new Set((docIds || []).map(String).filter(Boolean))].slice(0, 12);
    for (const key of keys) {
        const sec = await getKnowledgeSection(uid, key);
        if (!sec?.sarahMayUse) {
            throw Object.assign(new Error(`Section ${key} is not shareable (Sarah may use is off).`), {
                status: 400,
                code: "SECTION_NOT_SHAREABLE",
            });
        }
    }
    for (const docId of docs) {
        const doc = await getPersonalKnowledgeDocument(uid, docId);
        if (!doc) {
            throw Object.assign(new Error(`Document ${docId} not found`), { status: 404, code: "DOC_NOT_FOUND" });
        }
        if (!doc.sarahMayUse || doc.status !== "ready") {
            throw Object.assign(new Error(`Document ${doc.fileName || docId} is not shareable yet.`), {
                status: 400,
                code: "DOC_NOT_SHAREABLE",
            });
        }
    }
    return { sectionKeys: keys, docIds: docs };
}

/**
 * @param {string} uid
 * @param {{ companyId: string, sectionKeys?: string[], docIds?: string[], ttlHours?: number, label?: string }} body
 */
export async function createKnowledgeShare(uid, body = {}) {
    const companyId = String(body.companyId || "").trim();
    if (!companyId) throw Object.assign(new Error("companyId required"), { status: 400, code: "COMPANY_REQUIRED" });
    await assertCompanyDiscoverableAsync(companyId);

    const { sectionKeys, docIds } = await validateShareTargets(uid, body.sectionKeys, body.docIds);
    if (!sectionKeys.length && !docIds.length) {
        throw Object.assign(new Error("Select at least one section or document to share"), {
            status: 400,
            code: "SHARE_EMPTY",
        });
    }

    const ttlHours = Math.min(Math.max(Number(body.ttlHours) || 24, 1), 24 * 30);
    const expiresAt = new Date(Date.now() + ttlHours * 3600000).toISOString();
    const disclosedFields = [
        ...sectionKeys.map((k) => `mk_section:${k}`),
        ...docIds.map((d) => `mk_doc:${d}`),
    ];

    const grant = createConsentGrant(uid, {
        scope: "my_knowledge_share",
        companyId,
        disclosedFields,
        expiresAt,
    });

    const shareId = `mkshare_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const row = {
        shareId,
        uid,
        companyId,
        sectionKeys,
        docIds,
        consentGrantId: grant.grantId,
        status: "active",
        label: String(body.label || "").slice(0, 120),
        expiresAt,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };

    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        memoryShares.set(shareKey(uid, shareId), row);
    } else {
        await setDoc(personalKnowledgeShareRef(uid, shareId), {
            ...row,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });
    }

    return normalizeShareRow(row);
}

export async function listKnowledgeShares(uid) {
    if (!uid) return [];
    let rows = [];
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        for (const [key, row] of memoryShares) {
            if (!key.startsWith(`${uid}:`)) continue;
            rows.push(row);
        }
    } else {
        const snap = await getDocs(query(personalKnowledgeSharesCollectionRef(uid), queryLimit(50)));
        rows = snap.docs.map((d) => ({ shareId: d.id, uid, ...d.data() }));
    }
    return rows
        .map((r) => normalizeShareRow(r))
        .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
}

export async function getActiveKnowledgeShareForCompany(uid, companyId) {
    const cid = String(companyId || "").trim();
    if (!uid || !cid) return null;
    const shares = await listKnowledgeShares(uid);
    for (const share of shares) {
        if (share.companyId !== cid || share.status !== "active") continue;
        if (share.expiresAt && Date.parse(share.expiresAt) < Date.now()) continue;
        try {
            await validateConsentGrantAsync(uid, share.consentGrantId, { companyId: cid });
            return share;
        } catch {
            /* consent ended */
        }
    }
    return null;
}

/**
 * @param {string} uid
 * @param {string} shareId
 */
export async function revokeKnowledgeShare(uid, shareId) {
    const id = String(shareId || "").trim();
    if (!id) throw Object.assign(new Error("shareId required"), { status: 400 });
    let row = null;
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        row = memoryShares.get(shareKey(uid, id));
    } else {
        const snap = await getDoc(personalKnowledgeShareRef(uid, id));
        row = snap.exists() ? { shareId: id, uid, ...snap.data() } : null;
    }
    if (!row) throw Object.assign(new Error("Share not found"), { status: 404, code: "SHARE_NOT_FOUND" });
    if (row.consentGrantId) {
        try {
            await revokeConsentGrant(uid, row.consentGrantId);
        } catch {
            /* already revoked */
        }
    }
    const next = { ...row, status: "revoked", updatedAt: new Date().toISOString() };
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        memoryShares.set(shareKey(uid, id), next);
    } else {
        await setDoc(personalKnowledgeShareRef(uid, id), { status: "revoked", updatedAt: serverTimestamp() }, { merge: true });
    }
    return normalizeShareRow(next);
}

function retrievalScopeForShare(share) {
    const hasDoc = share.docIds?.length;
    const hasSec = share.sectionKeys?.length;
    if (hasDoc && hasSec) return "all";
    if (hasDoc) return "documents";
    return "sections";
}

/**
 * Build text block attached to Sarah Network enquiries (Company Sarah only).
 */
export async function buildNetworkSharedKnowledgeMessageBlock(uid, companyId, queryText = "") {
    const share = await getActiveKnowledgeShareForCompany(uid, companyId);
    if (!share) return null;
    const query = String(queryText || "profile summary").trim().slice(0, 400) || "profile";
    const bundle = await getAuthorizedKnowledge(uid, query, {
        scope: retrievalScopeForShare(share),
        docIds: share.docIds,
        sectionKeys: share.sectionKeys,
        limit: 5,
    });
    if (!bundle.citations?.length) {
        return "User-consented My Knowledge share is active but no matching excerpts for this question (scoped to approved sections/documents only).";
    }
    const lines = [
        "User-consented My Knowledge excerpt (scope limited by share grant; do not reuse outside this enquiry):",
        bundle.sourcesBlock || "",
    ];
    for (const c of bundle.citations.slice(0, 4)) {
        lines.push(`- ${c.snippet || c.label || c.fileName}`);
    }
    return lines.join("\n").slice(0, 3500);
}

/**
 * Quick-pick helpers for UI: shareable sections/docs only.
 */
export async function listShareableKnowledgeSummary(uid) {
    const sections = (await listKnowledgeSections(uid)).filter((s) => s.sarahMayUse && knowledgeSectionHasContent(s));
    const documents = (await listPersonalKnowledgeDocuments(uid, { limit: 50 })).filter(
        (d) => d.sarahMayUse && d.status === "ready"
    );
    return {
        sections: sections.map((s) => ({ sectionKey: s.sectionKey, label: s.label })),
        documents: documents.map((d) => ({ docId: d.docId, fileName: d.fileName })),
    };
}

export function clearKnowledgeSharesForTests() {
    memoryShares.clear();
}