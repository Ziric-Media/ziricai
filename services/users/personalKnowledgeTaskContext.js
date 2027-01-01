/**
 * MK-06 — Tasks & Study use getAuthorizedKnowledge (no parallel search logic).
 */
import { getAuthorizedKnowledge } from "./personalKnowledgeRetrievalService.js";

const META_QUERY_KEYS = [
    "organisation",
    "organization",
    "item",
    "criteria",
    "subject",
    "govService",
    "company",
    "institution",
    "topic",
];

/**
 * @param {{ sourceDocIds?: string[], meta?: { sourceDocIds?: string[] } }} body
 */
export function normalizeSourceDocIds(body = {}) {
    const raw = body.sourceDocIds ?? body.meta?.sourceDocIds;
    if (!Array.isArray(raw)) return [];
    return raw.map((id) => String(id).trim()).filter(Boolean).slice(0, 12);
}

/**
 * @param {object} task
 * @param {string} [userMessage]
 */
export function buildTaskKnowledgeQuery(task, userMessage = "") {
    const parts = [task?.title, task?.notes, userMessage];
    const meta = task?.meta && typeof task.meta === "object" ? task.meta : {};
    for (const k of META_QUERY_KEYS) {
        if (meta[k]) parts.push(String(meta[k]));
    }
    const q = parts
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
    return q.slice(0, 480);
}

function compactCitations(citations) {
    return (citations || []).slice(0, 8).map((c) => ({
        kind: c.kind,
        docId: c.docId || null,
        sectionKey: c.sectionKey || null,
        chunkIndex: c.chunkIndex ?? null,
        fileName: c.fileName || c.label || null,
        snippet: String(c.snippet || "").slice(0, 320),
        ref: c.ref || null,
    }));
}

/**
 * @param {string} uid
 * @param {object} task
 * @param {{ userMessage?: string, limit?: number }} [opts]
 */
export async function fetchAuthorizedKnowledgeForTask(uid, task, opts = {}) {
    const query = buildTaskKnowledgeQuery(task, opts.userMessage || "");
    if (query.length < 3) {
        return { query, bundle: null, skipped: "query_too_short" };
    }
    const pinned = normalizeSourceDocIds({ sourceDocIds: task?.sourceDocIds, meta: task?.meta });
    const scope = pinned.length ? "documents" : "all";
    const bundle = await getAuthorizedKnowledge(uid, query, {
        scope,
        docIds: pinned.length ? pinned : null,
        limit: Math.min(opts.limit || 6, 10),
    });
    return { query, bundle, skipped: bundle.citations?.length ? null : "no_hits" };
}

/**
 * Merge retrieval into task plan (intelligence / create).
 * @param {string} uid
 * @param {object} task
 */
export async function applyAuthorizedKnowledgeToTaskPlan(uid, task) {
    const { query, bundle } = await fetchAuthorizedKnowledgeForTask(uid, task, { limit: 6 });
    if (!bundle?.citations?.length) return null;

    const docIdsFromHits = bundle.citations.map((c) => c.docId).filter(Boolean);
    const sourceDocIds = [...new Set([...normalizeSourceDocIds(task), ...docIdsFromHits])].slice(0, 12);
    const extraSuggestions = bundle.citations.slice(0, 3).map((c) => {
        const label = c.fileName || c.label || c.sectionKey || "My Knowledge";
        const bit = String(c.snippet || "").trim().slice(0, 72);
        return bit ? `Ground in My Knowledge — ${label}: ${bit}${bit.length >= 72 ? "…" : ""}` : `Use My Knowledge source: ${label}`;
    });

    return {
        sourceDocIds,
        extraSuggestions,
        metaPatch: {
            knowledgeQuery: query,
            knowledgeRetrievedAt: new Date().toISOString(),
            knowledgeSourcesBlock: bundle.sourcesBlock || "",
            knowledgeCitations: compactCitations(bundle.citations),
            knowledgeRetrievalVersion: bundle.meta?.retrievalVersion || "mk-03-hybrid-lite-v1",
        },
    };
}

/**
 * Ephemeral prompt block for task-scoped Personal Sarah chat.
 */
export async function buildTaskChatKnowledgeBlock(uid, task, userMessage) {
    const { bundle } = await fetchAuthorizedKnowledgeForTask(uid, task, { userMessage, limit: 6 });
    if (!bundle?.citations?.length) return "";
    const lines = [
        "Authorized My Knowledge for this task (cite source refs when using these snippets; do not invent beyond this):",
        bundle.sourcesBlock || "",
    ];
    for (const c of bundle.citations.slice(0, 5)) {
        const label = c.fileName || c.label || c.sectionKey || "source";
        lines.push(`- [${label}] ${String(c.snippet || "").slice(0, 400)}`);
    }
    return lines.filter(Boolean).join("\n");
}

/**
 * @param {object} task
 */
export function taskKnowledgeForWorkspace(task) {
    const meta = task?.meta || {};
    return {
        sourceDocIds: normalizeSourceDocIds(task),
        sourcesBlock: meta.knowledgeSourcesBlock || "",
        citations: Array.isArray(meta.knowledgeCitations) ? meta.knowledgeCitations : [],
        query: meta.knowledgeQuery || null,
        retrievedAt: meta.knowledgeRetrievedAt || null,
    };
}