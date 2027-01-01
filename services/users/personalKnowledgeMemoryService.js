/**
 * MK-07 — Sarah Understanding memories with My Knowledge provenance.
 */
import { randomUUID } from "node:crypto";
import { getConfiguredStorageBackend } from "../storage/storageAdapter.js";
import {
    personalKnowledgeMemoriesCollectionRef,
    personalKnowledgeMemoryRef,
    getDoc,
    getDocs,
    setDoc,
    deleteDoc,
    query,
    queryLimit,
    serverTimestamp,
    useAdminBackend,
} from "../database/firestoreClient.js";
import { getKnowledgeSection } from "./personalKnowledgeService.js";
import { getPersonalKnowledgeDocument } from "./personalKnowledgeDocumentService.js";
import { getAuthorizedKnowledge } from "./personalKnowledgeRetrievalService.js";
import {
    formatKnowledgeSourcesBlock,
    normalizeKnowledgeCitation,
    knowledgeCitationRef,
} from "./personalKnowledgeCitations.js";

const memoryStore = new Map();

const CONFIDENCE_LEVELS = new Set(["confirmed", "needs_confirmation", "possibly_outdated"]);

function memoryKey(uid, memoryId) {
    return `${uid}:${memoryId}`;
}

function normalizeProvenance(input = {}) {
    const citations = Array.isArray(input.citations)
        ? input.citations.map((c) => normalizeKnowledgeCitation(c)).slice(0, 8)
        : [];
    return {
        origin: input.origin ? String(input.origin).slice(0, 40) : citations.length ? "knowledge" : "user",
        citations,
        sourcesBlock: String(input.sourcesBlock || (citations.length ? formatKnowledgeSourcesBlock(citations) : "")).slice(0, 4000),
    };
}

/**
 * @param {object} row
 */
export function normalizeUnderstandingMemory(row) {
    if (!row) return null;
    const provenance = normalizeProvenance(row.provenance || {});
    return {
        memoryId: row.memoryId || row.id,
        id: row.memoryId || row.id,
        uid: row.uid,
        type: row.type || "Note",
        title: row.title || "",
        snippet: row.snippet || "",
        confidence: CONFIDENCE_LEVELS.has(row.confidence) ? row.confidence : "needs_confirmation",
        sourceLabel: row.sourceLabel || row.source || "",
        source: row.sourceLabel || row.source || "",
        provenance,
        sarahMayUse: row.sarahMayUse !== false,
        legacyId: row.legacyId || null,
        createdAt: row.createdAt || null,
        updatedAt: row.updatedAt || null,
    };
}

function formatMemoryForClient(mem) {
    const row = normalizeUnderstandingMemory(mem);
    if (!row) return null;
    return {
        ...row,
        provenanceRefs: (row.provenance.citations || []).map((c) => knowledgeCitationRef(c)).filter(Boolean),
    };
}

/**
 * @param {string} uid
 * @param {{ limit?: number }} [opts]
 */
export async function listUnderstandingMemories(uid, { limit: cap = 50 } = {}) {
    if (!uid) return [];
    const limit = Math.min(Math.max(Number(cap) || 50, 1), 100);
    let rows = [];
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        for (const [key, row] of memoryStore) {
            if (!key.startsWith(`${uid}:`)) continue;
            rows.push(row);
        }
    } else {
        const snap = await getDocs(query(personalKnowledgeMemoriesCollectionRef(uid), queryLimit(limit)));
        rows = snap.docs.map((d) => ({ memoryId: d.id, uid, ...d.data() }));
    }
    rows.sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")));
    return rows.slice(0, limit).map((r) => formatMemoryForClient(r)).filter(Boolean);
}

export async function getUnderstandingMemory(uid, memoryId) {
    if (!uid || !memoryId) return null;
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        return formatMemoryForClient(memoryStore.get(memoryKey(uid, memoryId)));
    }
    const snap = await getDoc(personalKnowledgeMemoryRef(uid, memoryId));
    if (!snap.exists()) return null;
    return formatMemoryForClient({ memoryId: snap.id, uid, ...snap.data() });
}

/**
 * @param {string} uid
 * @param {{ title?: string, snippet?: string, sectionKey?: string, docId?: string, inferProvenance?: boolean }} input
 */
export async function inferUnderstandingMemoryProvenance(uid, input = {}) {
    const title = String(input.title || "").trim();
    const snippet = String(input.snippet || "").trim();
    const sectionKey = input.sectionKey ? String(input.sectionKey).trim() : "";
    const docId = input.docId ? String(input.docId).trim() : "";

    if (sectionKey) {
        const sec = await getKnowledgeSection(uid, sectionKey).catch(() => null);
        if (sec?.sarahMayUse) {
            const citations = [
                normalizeKnowledgeCitation({
                    kind: "section",
                    sectionKey,
                    label: sec.label,
                    snippet: String(sec.content || snippet).slice(0, 320),
                }),
            ];
            return {
                provenance: normalizeProvenance({ origin: "knowledge", citations }),
            };
        }
    }

    if (docId) {
        const doc = await getPersonalKnowledgeDocument(uid, docId);
        if (doc?.sarahMayUse && doc.status === "ready") {
            const citations = [
                normalizeKnowledgeCitation({
                    kind: "document",
                    docId,
                    fileName: doc.fileName,
                    snippet: String(doc.textPreview || snippet).slice(0, 320),
                }),
            ];
            return {
                provenance: normalizeProvenance({ origin: "knowledge", citations }),
            };
        }
    }

    const queryText = `${title} ${snippet}`.trim();
    if (queryText.length < 3) {
        return { provenance: normalizeProvenance({ origin: "user", citations: [] }) };
    }
    const bundle = await getAuthorizedKnowledge(uid, queryText, { scope: "all", limit: 4 });
    const citations = (bundle.citations || []).slice(0, 4).map((c) => normalizeKnowledgeCitation(c));
    return {
        provenance: normalizeProvenance({
            origin: citations.length ? "knowledge" : "chat",
            citations,
            sourcesBlock: bundle.sourcesBlock,
        }),
    };
}

/**
 * @param {string} uid
 * @param {object} body
 */
export async function upsertUnderstandingMemory(uid, body = {}) {
    if (!uid) throw Object.assign(new Error("uid required"), { status: 400 });
    const title = String(body.title || "").trim();
    if (!title) throw Object.assign(new Error("Memory title required"), { status: 400, code: "TITLE_REQUIRED" });

    const memoryId =
        String(body.memoryId || body.id || "").trim() ||
        `mkmem_${randomUUID()}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);

    const existing = await getUnderstandingMemory(uid, memoryId);
    let provenance = body.provenance ? normalizeProvenance(body.provenance) : existing?.provenance || normalizeProvenance({});

    const shouldInfer = body.inferProvenance === true || (body.confidence === "confirmed" && !provenance.citations.length);
    if (shouldInfer) {
        const inferred = await inferUnderstandingMemoryProvenance(uid, {
            title,
            snippet: String(body.snippet || existing?.snippet || "").trim(),
            sectionKey: body.sectionKey,
            docId: body.docId,
        });
        provenance = inferred.provenance;
    }

    const row = {
        memoryId,
        uid,
        type: String(body.type || existing?.type || "Note").slice(0, 80),
        title: title.slice(0, 200),
        snippet: String(body.snippet ?? existing?.snippet ?? "").slice(0, 4000),
        confidence: CONFIDENCE_LEVELS.has(body.confidence) ? body.confidence : existing?.confidence || "needs_confirmation",
        sourceLabel: String(body.sourceLabel ?? body.source ?? existing?.sourceLabel ?? "").slice(0, 500),
        provenance,
        sarahMayUse: body.sarahMayUse !== false,
        legacyId: body.legacyId ? String(body.legacyId).slice(0, 80) : existing?.legacyId || null,
        updatedAt: new Date().toISOString(),
        createdAt: existing?.createdAt || new Date().toISOString(),
    };

    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        memoryStore.set(memoryKey(uid, memoryId), row);
    } else {
        await setDoc(personalKnowledgeMemoryRef(uid, memoryId), {
            ...row,
            createdAt: existing?.createdAt ? existing.createdAt : serverTimestamp(),
            updatedAt: serverTimestamp(),
        });
    }
    return formatMemoryForClient(row);
}

/**
 * @param {string} uid
 * @param {string} memoryId
 */
export async function deleteUnderstandingMemory(uid, memoryId) {
    if (!uid || !memoryId) throw Object.assign(new Error("memoryId required"), { status: 400 });
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        memoryStore.delete(memoryKey(uid, memoryId));
        return { deleted: true, memoryId };
    }
    await deleteDoc(personalKnowledgeMemoryRef(uid, memoryId));
    return { deleted: true, memoryId };
}

/**
 * Confirmed memories with provenance refs for Personal Sarah digest.
 */
export async function buildUnderstandingMemoryDigest(uid, maxChars = 2000) {
    const rows = await listUnderstandingMemories(uid, { limit: 24 });
    const confirmed = rows.filter((m) => m.sarahMayUse && m.confidence === "confirmed");
    if (!confirmed.length) return null;
    const parts = [];
    let used = 0;
    for (const m of confirmed) {
        const refs = (m.provenance?.citations || []).map((c) => knowledgeCitationRef(c)).filter(Boolean);
        const refLine = refs.length ? ` refs: ${refs.join(", ")}` : "";
        const block = `- [${m.type}] ${m.title}: ${String(m.snippet || "").slice(0, 280)}${refLine}`;
        if (used + block.length > maxChars) break;
        parts.push(block);
        used += block.length + 1;
    }
    return parts.length ? `Sarah's Understanding (user-approved memories — cite refs when using):\n${parts.join("\n")}` : null;
}

export function clearUnderstandingMemoriesForTests() {
    memoryStore.clear();
}