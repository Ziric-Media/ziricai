/**
 * PSP-02 Phase C — chunk index + semantic-lite retrieval for My Knowledge documents.
 */
import { getConfiguredStorageBackend } from "../storage/storageAdapter.js";
import {
    getDocs,
    query,
    queryLimit,
    setDoc,
    deleteDoc,
    personalKnowledgeDocumentChunksCollectionRef,
    personalKnowledgeDocumentChunkRef,
    useAdminBackend,
} from "../database/firestoreClient.js";

const CHUNK_CHARS = 1400;
const CHUNK_OVERLAP = 180;
const MAX_CHUNKS_PER_DOC = 64;
const MAX_CHUNKS_SEARCH = 400;

/** @type {Map<string, { chunkIndex: number, text: string, docId: string }[]>} */
const memoryChunksByDoc = new Map();

function memoryDocKey(uid, docId) {
    return `${uid}:${docId}`;
}

export function splitTextIntoChunks(text, { chunkChars = CHUNK_CHARS, overlap = CHUNK_OVERLAP } = {}) {
    const raw = String(text || "").replace(/\r\n/g, "\n").trim();
    if (!raw) return [];
    const chunks = [];
    let start = 0;
    while (start < raw.length && chunks.length < MAX_CHUNKS_PER_DOC) {
        const end = Math.min(raw.length, start + chunkChars);
        const slice = raw.slice(start, end).trim();
        if (slice) chunks.push(slice);
        if (end >= raw.length) break;
        start = Math.max(0, end - overlap);
    }
    return chunks;
}

function tokenize(text) {
    const words = String(text || "")
        .toLowerCase()
        .match(/[a-z0-9][a-z0-9'’-]*/gi) || [];
    const out = [];
    for (const w of words) {
        if (w.length >= 2) out.push(w);
    }
    for (let i = 0; i < words.length - 1; i++) {
        if (words[i].length >= 3 && words[i + 1].length >= 3) {
            out.push(`${words[i]} ${words[i + 1]}`.toLowerCase());
        }
    }
    return out;
}

function termFrequencyVector(tokens) {
    const freq = new Map();
    for (const t of tokens) freq.set(t, (freq.get(t) || 0) + 1);
    let norm = 0;
    for (const v of freq.values()) norm += v * v;
    norm = Math.sqrt(norm) || 1;
    return { freq, norm };
}

function cosineSimilarity(a, b) {
    let dot = 0;
    const smaller = a.freq.size < b.freq.size ? a.freq : b.freq;
    const larger = a.freq.size < b.freq.size ? b.freq : a.freq;
    for (const [term, w] of smaller) {
        const w2 = larger.get(term);
        if (w2) dot += w * w2;
    }
    return dot / (a.norm * b.norm);
}

async function deleteChunksForDocument(uid, docId) {
    memoryChunksByDoc.delete(memoryDocKey(uid, docId));
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) return;
    const col = personalKnowledgeDocumentChunksCollectionRef(uid, docId);
    const snap = await getDocs(query(col, queryLimit(120)));
    for (const row of snap.docs) {
        const chunkIndex = row.data?.chunkIndex ?? row.id;
        await deleteDoc(personalKnowledgeDocumentChunkRef(uid, docId, chunkIndex));
    }
}

export async function indexPersonalKnowledgeDocumentChunks(uid, docId, fullText) {
    const chunks = splitTextIntoChunks(fullText);
    await deleteChunksForDocument(uid, docId);
    if (!chunks.length) return { chunkCount: 0 };

    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        const list = chunks.map((text, chunkIndex) => ({ chunkIndex, text, docId }));
        memoryChunksByDoc.set(memoryDocKey(uid, docId), list);
        return { chunkCount: chunks.length };
    }

    for (let i = 0; i < chunks.length; i++) {
        await setDoc(
            personalKnowledgeDocumentChunkRef(uid, docId, i),
            {
                uid,
                docId,
                chunkIndex: i,
                text: chunks[i],
                charCount: chunks[i].length,
            },
            { merge: true }
        );
    }
    return { chunkCount: chunks.length };
}

async function loadChunksForUserDocuments(uid, docIds) {
    const cap = MAX_CHUNKS_SEARCH;
    const hits = [];
    if (getConfiguredStorageBackend() === "memory" || !useAdminBackend()) {
        const idSet = new Set(docIds);
        for (const [key, rows] of memoryChunksByDoc) {
            if (!key.startsWith(`${uid}:`)) continue;
            const docId = key.slice(uid.length + 1);
            if (idSet.size && !idSet.has(docId)) continue;
            for (const row of rows) {
                hits.push({ docId, chunkIndex: row.chunkIndex, text: row.text });
                if (hits.length >= cap) return hits;
            }
        }
        return hits;
    }

    for (const docId of docIds) {
        const col = personalKnowledgeDocumentChunksCollectionRef(uid, docId);
        const snap = await getDocs(query(col, queryLimit(MAX_CHUNKS_PER_DOC)));
        for (const row of snap.docs) {
            const data = row.data;
            hits.push({
                docId,
                chunkIndex: data.chunkIndex ?? row.id,
                text: data.text || "",
            });
            if (hits.length >= cap) break;
        }
        if (hits.length >= cap) break;
    }
    return hits;
}

/**
 * Semantic-lite search across document chunks (TF cosine + bigrams).
 */
export async function searchPersonalKnowledgeChunks(uid, queryStr, { docIds = [], limit = 8 } = {}) {
    const qTokens = tokenize(queryStr);
    if (!qTokens.length) return { matches: [], query: String(queryStr || "").trim() };
    const qVec = termFrequencyVector(qTokens);
    const ids = Array.isArray(docIds) ? docIds.filter(Boolean) : [];
    const chunks = await loadChunksForUserDocuments(uid, ids);
    const scored = [];
    for (const ch of chunks) {
        const tVec = termFrequencyVector(tokenize(ch.text));
        let score = cosineSimilarity(qVec, tVec);
        const lower = ch.text.toLowerCase();
        const ql = String(queryStr || "").trim().toLowerCase();
        if (ql && lower.includes(ql)) score += 0.35;
        if (score < 0.08) continue;
        scored.push({
            docId: ch.docId,
            chunkIndex: ch.chunkIndex,
            snippet: ch.text.replace(/\s+/g, " ").trim().slice(0, 360),
            score,
        });
    }
    scored.sort((a, b) => b.score - a.score);
    return {
        matches: scored.slice(0, Math.min(Math.max(limit, 1), 12)),
        query: String(queryStr || "").trim(),
    };
}

export async function purgePersonalKnowledgeDocumentChunks(uid, docId) {
    await deleteChunksForDocument(uid, String(docId || "").trim());
}

export function clearPersonalKnowledgeChunksForTests() {
    memoryChunksByDoc.clear();
}