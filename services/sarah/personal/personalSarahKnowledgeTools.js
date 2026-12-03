/**
 * PSP-02 Phase A — Personal Sarah ↔ My Knowledge tools (authorized sections only).
 */
import {
    KNOWLEDGE_SECTION_KEYS,
    listKnowledgeSectionsForSarah,
    readKnowledgeSectionForSarah,
    searchMyKnowledgeSections,
} from "../../users/personalKnowledgeService.js";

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
];

function formatSectionInventory(rows) {
    if (!rows.length) {
        return {
            message:
                "No My Knowledge sections have saved content yet. Ask the user to open **My Knowledge** in the Sarah App, fill in a category (e.g. Career, Education, Personal profile), and ensure **Sarah may use** is on. Note: file uploads in the app currently store metadata on-device only — structured category saves sync to Sarah.",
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
        return {
            success: true,
            tool: toolName,
            message: inv.message,
            data: { sections: rows, counts: inv.counts },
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
        return {
            success: true,
            tool: toolName,
            message: `[${result.section.label || sectionKey}]\n${result.formatted}`,
            data: {
                sectionKey,
                label: result.section.label,
                authorized: true,
                charCount: result.formatted.length,
            },
        };
    }
    if (toolName === "searchMyKnowledge") {
        const query = String(args.query || "").trim();
        if (!query) {
            return { success: false, tool: toolName, error: "query is required" };
        }
        const maxResults = Math.min(Math.max(Number(args.maxResults) || 6, 1), 12);
        const { matches, query: normalized } = await searchMyKnowledgeSections(ctx.uid, query, {
            limit: maxResults,
        });
        if (!matches.length) {
            return {
                success: true,
                tool: toolName,
                message: `No authorized My Knowledge sections matched "${normalized}". Try listKnowledgeSections to see what is saved and which permissions are on.`,
                data: { matches: [], query: normalized },
            };
        }
        const body = matches
            .map(
                (m, i) =>
                    `${i + 1}. ${m.label} (${m.sectionKey})\n${m.snippet.replace(/\s+/g, " ").trim()}`
            )
            .join("\n\n");
        return {
            success: true,
            tool: toolName,
            message: `Matches for "${normalized}":\n\n${body}`,
            data: { matches, query: normalized },
        };
    }
    return { success: false, tool: toolName, error: `Unknown knowledge tool: ${toolName}` };
}