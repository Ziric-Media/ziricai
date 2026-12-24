/**
 * PSP-02 — Personal Sarah ↔ My Knowledge (sections + documents).
 */
import {
    KNOWLEDGE_SECTION_KEYS,
    listKnowledgeSectionsForSarah,
    readKnowledgeSectionForSarah,
    searchMyKnowledgeSections,
} from "../../users/personalKnowledgeService.js";
import {
    listPersonalKnowledgeDocuments,
    readPersonalKnowledgeDocumentText,
} from "../../users/personalKnowledgeDocumentService.js";
import { formatKnowledgeSourcesBlock, normalizeKnowledgeCitation } from "../../users/personalKnowledgeCitations.js";

export const PERSONAL_SARAH_KNOWLEDGE_TOOL_DEFINITIONS = [
    {
        type: "function",
        function: {
            name: "listKnowledgeSections",
            description:
                "List the user's My Knowledge categories: labels, whether Sarah may use each section, whether content exists, and a short excerpt. Use when the user asks what you know about them, what's saved in My Knowledge, or what sections they have filled in.",
            parameters: {
                type: "object",
                properties: {},
            },
        },
    },
    {
        type: "function",
        function: {
            name: "readKnowledgeSection",
            description:
                "Read one My Knowledge section by sectionKey (from listKnowledgeSections). Returns formatted content only when the user has allowed Sarah to use that section.",
            parameters: {
                type: "object",
                properties: {
                    sectionKey: {
                        type: "string",
                        description:
                            "Section id e.g. personal_profile, career, education, documents, family, business",
                    },
                },
                required: ["sectionKey"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: "searchMyKnowledge",
            description:
                "Search across My Knowledge sections the user has authorized Sarah to use (keywords e.g. CV, qualifications, biography, business).",
            parameters: {
                type: "object",
                properties: {
                    query: { type: "string", description: "Search phrase or keywords" },
                    maxResults: { type: "number", description: "Max matching sections (1-12, default 6)" },
                },
                required: ["query"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: "listKnowledgeDocuments",
            description:
                "List uploaded My Knowledge documents (CV, certificates, PDFs, etc.) with processing status: ready, processing, failed, or unsupported.",
            parameters: { type: "object", properties: {} },
        },
    },
    {
        type: "function",
        function: {
            name: "readKnowledgeDocument",
            description: "Read extracted text from an uploaded document by docId (from listKnowledgeDocuments).",
            parameters: {
                type: "object",
                properties: {
                    docId: { type: "string", description: "Document id from listKnowledgeDocuments" },
                },
                required: ["docId"],
            },
        },
    },
];

function formatSectionInventory(rows) {
    if (!rows.length) {
        return {
            message:
                "No My Knowledge sections have saved content yet. Ask the user to open **My Knowledge**, fill in a category, and ensure **Sarah may use** is on — or upload a PDF/text file from My Knowledge (then call listKnowledgeDocuments).",
            rows: [],
        };
    }
    const authorized = rows.filter((r) => r.sarahMayUse && r.hasContent);
    const lockedWithContent = rows.filter((r) => !r.sarahMayUse && r.hasContent);
    const empty = rows.filter((r) => !r.hasContent);
    const lines = [];
    if (authorized.length) {
        lines.push(`Authorized for Sarah (${authorized.length}):`);
        for (const r of authorized) {
            lines.push(
                `- ${r.label} (${r.sectionKey})${r.excerpt ? ` — ${r.excerpt.replace(/\s+/g, " ").slice(0, 160)}` : ""}`
            );
        }
    }
    if (lockedWithContent.length) {
        lines.push(`Saved but Sarah may not use yet (${lockedWithContent.length}): ${lockedWithContent.map((r) => r.label).join(", ")}`);
    }
    if (empty.length) {
        lines.push(`Empty categories: ${empty.length} (user can add these in My Knowledge).`);
    }
    return {
        message: lines.join("\n"),
        rows,
        counts: {
            total: rows.length,
            authorizedWithContent: authorized.length,
            lockedWithContent: lockedWithContent.length,
            empty: empty.length,
        },
    };
}

export async function executePersonalSarahKnowledgeTool(toolName, ctx, args = {}) {
    if (!ctx?.uid) {
        return { success: false, tool: toolName, error: "Not signed in" };
    }
  if (toolName === "listKnowledgeSections") {
        const rows = await listKnowledgeSectionsForSarah(ctx.uid);
        const inv = formatSectionInventory(rows);
        const docs = await listPersonalKnowledgeDocuments(ctx.uid, { limit: 30 });
        let docLine = "";
        if (docs.length) {
            const summary = docs
                .slice(0, 12)
                .map((d) => `${d.fileName} (${d.status}${d.sarahMayUse ? "" : ", locked"})`)
                .join("; ");
            docLine = `\n\nUploaded documents (${docs.length}): ${summary}${docs.length > 12 ? " …" : ""}`;
        }
        return {
            success: true,
            tool: toolName,
            message: `${inv.message}${docLine}`,
            data: { sections: rows, counts: inv.counts, documents: docs.length },
        };
    }
    if (toolName === "listKnowledgeDocuments") {
        const docs = await listPersonalKnowledgeDocuments(ctx.uid, { limit: 40 });
        if (!docs.length) {
            return {
                success: true,
                tool: toolName,
                message:
                    "No documents uploaded yet. Ask the user to open **My Knowledge → Upload** and add PDF, Word, or text files (up to 8MB).",
                data: { documents: [] },
            };
        }
        const lines = docs.map(
            (d, i) =>
                `${i + 1}. ${d.fileName} — ${d.status} · docId=${d.docId}${d.sarahMayUse ? "" : " · Sarah may use OFF"}${d.textPreview ? ` — ${d.textPreview.slice(0, 120)}` : ""}`
        );
        return {
            success: true,
            tool: toolName,
            message: `My Knowledge documents:\n${lines.join("\n")}`,
            data: { documents: docs },
        };
    }
    if (toolName === "readKnowledgeDocument") {
        const docId = String(args.docId || "").trim();
        if (!docId) return { success: false, tool: toolName, error: "docId is required" };
        const result = await readPersonalKnowledgeDocumentText(ctx.uid, docId);
        const citation = result.authorized
            ? normalizeKnowledgeCitation({
                  kind: "document",
                  docId,
                  fileName: result.doc?.fileName,
                  snippet: (result.text || result.message || "").slice(0, 200),
                  score: 1,
              })
            : null;
        const sources = citation ? formatKnowledgeSourcesBlock([citation], { max: 1 }) : "";
        const message = sources ? `${result.message}\n\n${sources}` : result.message;
        return {
            success: true,
            tool: toolName,
            message,
            data: { docId, authorized: result.authorized, status: result.doc?.status, citations: citation ? [citation] : [] },
        };
    }
    if (toolName === "readKnowledgeSection") {
        const sectionKey = String(args.sectionKey || "").trim();
        if (!sectionKey) {
            return { success: false, tool: toolName, error: "sectionKey is required" };
        }
        if (!KNOWLEDGE_SECTION_KEYS.includes(sectionKey)) {
            const known = KNOWLEDGE_SECTION_KEYS.slice(0, 8).join(", ");
            return {
                success: false,
                tool: toolName,
                error: `Unknown section "${sectionKey}". Call listKnowledgeSections first. Known examples: ${known}, …`,
            };
        }
        const result = await readKnowledgeSectionForSarah(ctx.uid, sectionKey);
        if (!result.authorized) {
            return {
                success: true,
                tool: toolName,
                message: result.message,
                data: { sectionKey, authorized: false },
            };
        }
        if (!result.formatted?.trim()) {
            return {
                success: true,
                tool: toolName,
                message: `The "${result.section.label || sectionKey}" section is empty. Ask the user to add details in My Knowledge.`,
                data: { sectionKey, authorized: true, empty: true },
            };
        }
        const citation = normalizeKnowledgeCitation({
            kind: "section",
            sectionKey,
            label: result.section.label || sectionKey,
            snippet: result.formatted.slice(0, 200),
            score: 1,
        });
        const sources = formatKnowledgeSourcesBlock([citation], { max: 1 });
        return {
            success: true,
            tool: toolName,
            message: `[${result.section.label || sectionKey}]\n${result.formatted}\n\n${sources}`,
            data: {
                sectionKey,
                label: result.section.label,
                authorized: true,
                charCount: result.formatted.length,
                citations: [citation],
            },
        };
    }
    if (toolName === "searchMyKnowledge") {
        const query = String(args.query || "").trim();
        if (!query) {
            return { success: false, tool: toolName, error: "query is required" };
        }
        const maxResults = Math.min(Math.max(Number(args.maxResults) || 6, 1), 12);
        const { getAuthorizedKnowledge } = await import("../../users/personalKnowledgeRetrievalService.js");
        const bundle = await getAuthorizedKnowledge(ctx.uid, query, { scope: "all", limit: maxResults });
        const normalized = bundle.query;
        if (!bundle.sections.length && !bundle.documents.length) {
            return {
                success: true,
                tool: toolName,
                message: `No My Knowledge sections or documents matched "${normalized}". Try listKnowledgeSections and listKnowledgeDocuments.`,
                data: { matches: [], documents: [], query: normalized, citations: [] },
            };
        }
        const parts = [];
        if (bundle.sections.length) {
            parts.push(
                "Categories:",
                ...bundle.sections.map(
                    (m, i) =>
                        `${i + 1}. ${m.label} (${m.sectionKey})\n${m.snippet.replace(/\s+/g, " ").trim()}`
                )
            );
        }
        if (bundle.documents.length) {
            parts.push(
                "Documents:",
                ...bundle.documents.map(
                    (m, i) => `${i + 1}. ${m.fileName} (docId=${m.docId})\n${m.snippet.replace(/\s+/g, " ").trim()}`
                )
            );
        }
        const sources = bundle.sourcesBlock ? `\n\n${bundle.sourcesBlock}` : "";
        return {
            success: true,
            tool: toolName,
            message: `Matches for "${normalized}":\n\n${parts.join("\n\n")}${sources}`,
            data: {
                matches: bundle.sections,
                documents: bundle.documents,
                query: normalized,
                citations: bundle.citations,
            },
        };
    }
    return { success: false, tool: toolName, error: `Unknown knowledge tool: ${toolName}` };
}