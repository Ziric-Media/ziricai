/**
 * MK-03 — normalised My Knowledge citation refs for Sarah and APIs.
 */

/**
 * @param {object} c
 * @returns {string}
 */
export function knowledgeCitationRef(c) {
    if (!c) return "unknown";
    if (c.kind === "section" && c.sectionKey) return `section:${c.sectionKey}`;
    if (c.kind === "chunk" && c.docId != null) return `doc:${c.docId}#chunk:${c.chunkIndex ?? 0}`;
    if (c.docId) return `doc:${c.docId}`;
    return c.kind || "unknown";
}

/**
 * @param {object} c
 * @returns {string}
 */
export function formatKnowledgeCitationLine(c, index = 0) {
    const ref = knowledgeCitationRef(c);
    const label = c.fileName || c.label || c.sectionKey || "Source";
    const prefix = index > 0 ? `${index}. ` : "";
    if (c.kind === "section") {
        return `${prefix}[${ref}] My Knowledge → ${label}`;
    }
    if (c.kind === "chunk" && c.chunkIndex != null) {
        return `${prefix}[${ref}] ${label} (section ${Number(c.chunkIndex) + 1})`;
    }
    return `${prefix}[${ref}] ${label}`;
}

/**
 * @param {object[]} citations
 * @param {{ max?: number }} [opts]
 */
export function formatKnowledgeSourcesBlock(citations, { max = 5 } = {}) {
    const list = (citations || []).slice(0, max);
    if (!list.length) return "";
    return `Sources (My Knowledge):\n${list.map((c, i) => formatKnowledgeCitationLine(c, i + 1)).join("\n")}`;
}

/**
 * @param {object} raw
 * @returns {object}
 */
export function normalizeKnowledgeCitation(raw) {
    const kind = raw.kind || (raw.sectionKey ? "section" : raw.chunkIndex != null ? "chunk" : "document");
    return {
        kind,
        sectionKey: raw.sectionKey || null,
        docId: raw.docId || null,
        chunkIndex: raw.chunkIndex != null ? Number(raw.chunkIndex) : null,
        fileName: raw.fileName || raw.label || "",
        label: raw.label || raw.fileName || "",
        snippet: String(raw.snippet || "").replace(/\s+/g, " ").trim().slice(0, 360),
        score: Number(raw.score) || 0,
        ref: knowledgeCitationRef({ ...raw, kind }),
    };
}