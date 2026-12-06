/**
 * MK-03 — unified authorised My Knowledge retrieval (hybrid-lite v1).
 * See docs/architecture/MK-03_RETRIEVAL_INTELLIGENCE.md
 */
import { searchMyKnowledgeSections } from "./personalKnowledgeService.js";
import { searchKnowledgeDocuments } from "./personalKnowledgeDocumentService.js";
import { formatKnowledgeSourcesBlock, normalizeKnowledgeCitation } from "./personalKnowledgeCitations.js";

/**
 * @param {string} uid
 * @param {string} query
 * @param {{
 *   scope?: 'all'|'sections'|'documents',
 *   collections?: string[],
 *   docIds?: string[],
 *   sectionKeys?: string[],
 *   limit?: number,
 * }} [opts]
 */
export async function getAuthorizedKnowledge(uid, query, opts = {}) {
    const limit = Math.min(Math.max(Number(opts.limit) || 8, 1), 12);
    const scope = String(opts.scope || "all").toLowerCase();
    const docIds = Array.isArray(opts.docIds) ? opts.docIds.filter(Boolean).map(String) : null;
    const sectionKeyAllow = Array.isArray(opts.sectionKeys)
        ? new Set(opts.sectionKeys.filter(Boolean).map(String))
        : null;
    const citations = [];

    let sections = [];
    let documents = [];
    let chunks = [];

    if (scope === "all" || scope === "sections") {
        const sec = await searchMyKnowledgeSections(uid, query, { limit: sectionKeyAllow ? Math.max(limit, 12) : limit });
        sections = (sec.matches || []).filter((m) => !sectionKeyAllow || sectionKeyAllow.has(m.sectionKey));
        for (const m of sections) {
            citations.push(
                normalizeKnowledgeCitation({
                    kind: "section",
                    sectionKey: m.sectionKey,
                    label: m.label,
                    fileName: m.label,
                    snippet: m.snippet,
                    score: m.score,
                })
            );
        }
    }

    if (scope === "all" || scope === "documents") {
        const doc = await searchKnowledgeDocuments(uid, query, { limit, docIds });
        for (const m of doc.matches || []) {
            documents.push(m);
            citations.push(
                normalizeKnowledgeCitation({
                    kind: m.matchKind === "chunk" ? "chunk" : "document",
                    docId: m.docId,
                    chunkIndex: m.chunkIndex,
                    fileName: m.fileName,
                    snippet: m.snippet,
                    score: m.score,
                })
            );
            if (m.matchKind === "chunk") chunks.push(m);
        }
    }

    citations.sort((a, b) => (b.score || 0) - (a.score || 0));
    const top = citations.slice(0, limit);

    return {
        query: String(query || "").trim(),
        sections,
        documents,
        chunks,
        citations: top,
        sourcesBlock: formatKnowledgeSourcesBlock(top),
        meta: {
            partial: false,
            denied: [],
            retrievalVersion: "mk-03-hybrid-lite-v1",
            collectionsFilter: opts.collections?.length ? "not_implemented" : null,
        },
    };
}