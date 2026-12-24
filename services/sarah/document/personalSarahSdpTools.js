/**
 * SDP-03 (v1 tool) — Personal Sarah Document Studio PDF production.
 */
import {
    createPersonalSarahPdfDeliverable,
    listPersonalSarahDeliverables,
} from "../../users/personalSarahDeliverableService.js";

export const PERSONAL_SARAH_SDP_TOOL_DEFINITIONS = [
    {
        type: "function",
        function: {
            name: "produceDocumentPdf",
            description:
                "Generate a professional downloadable PDF deliverable (report, proposal, plan, policy, profile, letter, etc.). " +
                "Provide full document body as markdown with clear headings. Use GFM pipe tables (| Col | Col | with header separator row) for figures, timelines, and comparisons. " +
                "Pick docType so the PDF uses the right cover template (proposal, research_report, policy, company_profile, etc.). " +
                "For research_report: required sections (Executive summary, Key findings, Assumptions and limitations, Recommendations, References) and sources[] with at least 2 citations from tools. " +
                "Returns a download link for the user. Use after gathering content (My Knowledge, web search, or user details). " +
                "Do not claim the PDF is ready without calling this tool successfully.",
            parameters: {
                type: "object",
                properties: {
                    docType: {
                        type: "string",
                        enum: [
                            "research_report",
                            "report",
                            "proposal",
                            "business_plan",
                            "company_profile",
                            "feasibility_study",
                            "project_plan",
                            "policy",
                            "letter",
                            "formal_report",
                            "educational",
                            "other",
                        ],
                    },
                    title: { type: "string", description: "Document title on the cover" },
                    summary: { type: "string", description: "One or two sentences for the chat card" },
                    markdown: {
                        type: "string",
                        description:
                            "Full document body in markdown. research_report must use ## Executive summary, ## Key findings (sourced facts) with [1] inline cites, ## Assumptions and limitations, ## Recommendations, ## References",
                    },
                    preparedFor: { type: "string", description: "Optional audience or client name" },
                    parentDeliverableId: {
                        type: "string",
                        description:
                            "When revising a prior PDF (user asked to update/regenerate), pass the earlier deliverableId — version increments and history stays linked",
                    },
                    sources: {
                        type: "array",
                        description: "Traceable references used in research reports",
                        items: {
                            type: "object",
                            properties: {
                                title: { type: "string" },
                                url: { type: "string" },
                                kind: { type: "string", description: "e.g. web, my_knowledge, news" },
                                accessedAt: { type: "string", description: "ISO date when consulted" },
                            },
                        },
                    },
                },
                required: ["docType", "title", "markdown"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: "listDocumentDeliverables",
            description: "List the user's recent Sarah Document Studio PDFs (title, date, download path).",
            parameters: {
                type: "object",
                properties: {
                    limit: { type: "number", description: "Max items (default 10)" },
                },
            },
        },
    },
];

/**
 * @param {string} toolName
 * @param {object} ctx {{ uid, sessionId? }}
 * @param {object} args
 */
export async function executePersonalSarahSdpTool(toolName, ctx, args = {}) {
    if (toolName === "produceDocumentPdf") {
        try {
            const created = await createPersonalSarahPdfDeliverable(ctx.uid, {
                docType: args.docType,
                title: args.title,
                summary: args.summary,
                markdown: args.markdown,
                preparedFor: args.preparedFor,
                parentDeliverableId: args.parentDeliverableId,
                sources: args.sources,
                sessionId: ctx.sessionId || null,
            });
            return {
                success: true,
                tool: toolName,
                message: created.summary
                    ? `PDF ready: ${created.title} — ${created.summary}`
                    : `PDF ready: ${created.title}`,
                data: { deliverable: created },
            };
        } catch (err) {
            console.error("[sdp] produceDocumentPdf failed", {
                code: err.code,
                message: err.message,
                uid: ctx?.uid,
            });
            return {
                success: false,
                tool: toolName,
                error: err.message || "PDF generation failed",
                code: err.code || "SDP_GENERATION_FAILED",
                data: err.details || undefined,
            };
        }
    }

    if (toolName === "listDocumentDeliverables") {
        const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 30);
        const rows = await listPersonalSarahDeliverables(ctx.uid, { limit });
        return {
            success: true,
            tool: toolName,
            message: rows.length
                ? `You have ${rows.length} recent PDF deliverable(s). Open **My Documents** in the menu for downloads and revisions.`
                : "No PDF deliverables yet — ask me to prepare a report or proposal and I'll generate a download.",
            data: { deliverables: rows },
        };
    }

    return { success: false, tool: toolName, error: `Unknown SDP tool: ${toolName}` };
}