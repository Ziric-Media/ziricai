/**
 * PSI-03 / PSI-05 — Personal Sarah tools (memory + structured drafting).
 */
import OpenAI from "openai";
import { bootstrapEnv } from "../../../env/startupEnv.js";
import {
    listUnderstandingMemories,
    upsertUnderstandingMemory,
} from "../../../users/personalKnowledgeMemoryService.js";
import { resolvePersonalSarahModelPolicy } from "../personalSarahModelPolicy.js";
import { resolveHybridModelRoute, HYBRID_MODULE } from "../../../ai/hybridModelRouter.js";
import { INTELLIGENCE_TIER } from "../../../ai/hybridModelCatalog.js";
import { getConsumerEntitlements } from "../../../revenue/entitlementEngine.js";
import { recordPersonalSarahModelCall } from "../personalSarahTurnUsage.js";

bootstrapEnv();

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

export const PERSONAL_SARAH_PSI_TOOL_DEFINITIONS = [
    {
        type: "function",
        function: {
            name: "listPersonalMemories",
            description:
                "List Sarah's Understanding memories (user-approved cross-session notes). Use when the user asks what you remember about them.",
            parameters: {
                type: "object",
                properties: {
                    limit: { type: "number", description: "Max memories (1-30, default 15)" },
                },
            },
        },
    },
    {
        type: "function",
        function: {
            name: "savePersonalMemory",
            description:
                "Save a durable fact or preference the user asked you to remember (Understanding memory). Use when they say remember that, keep in mind, or save this.",
            parameters: {
                type: "object",
                properties: {
                    title: { type: "string" },
                    snippet: { type: "string" },
                    confidence: {
                        type: "string",
                        enum: ["confirmed", "needs_confirmation"],
                        description: "Use confirmed only when user explicitly asked to save",
                    },
                    inferProvenance: {
                        type: "boolean",
                        description: "Try to link to My Knowledge sources",
                    },
                },
                required: ["title", "snippet"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: "draftStructuredDocument",
            description:
                "Create a structured professional document in markdown (proposal, email, report, bio, cover letter). Returns markdown the user can copy or attach to a Sarah Task.",
            parameters: {
                type: "object",
                properties: {
                    docType: {
                        type: "string",
                        enum: ["proposal", "email", "report", "bio", "cover_letter", "marketing", "creative"],
                    },
                    brief: { type: "string", description: "What to write, audience, tone, length" },
                    title: { type: "string" },
                },
                required: ["docType", "brief"],
            },
        },
    },
];

export async function executePersonalSarahPsiTool(toolName, ctx, args = {}) {
    if (toolName === "listPersonalMemories") {
        const limit = Math.min(Math.max(Number(args.limit) || 15, 1), 30);
        const rows = await listUnderstandingMemories(ctx.uid, { limit });
        const usable = rows.filter((m) => m.sarahMayUse);
        return {
            success: true,
            tool: toolName,
            message: usable.length
                ? `I have ${usable.length} memory item(s) in Understanding.`
                : "No Understanding memories saved yet — ask me to remember something and I'll store it with your approval.",
            data: { memories: usable },
        };
    }

    if (toolName === "savePersonalMemory") {
        const title = String(args.title || "").trim();
        const snippet = String(args.snippet || "").trim();
        if (!title || !snippet) {
            return { success: false, tool: toolName, error: "title and snippet required" };
        }
        const confidence = args.confidence === "confirmed" ? "confirmed" : "needs_confirmation";
        const mem = await upsertUnderstandingMemory(ctx.uid, {
            title,
            snippet,
            confidence,
            inferProvenance: Boolean(args.inferProvenance),
            sourceLabel: "Saved from Personal Sarah chat",
        });
        return {
            success: true,
            tool: toolName,
            message:
                confidence === "confirmed"
                    ? `Saved to Sarah's Understanding: "${title}".`
                    : `Saved as needs confirmation: "${title}" — confirm in My Knowledge → Understanding if you want it fully trusted.`,
            data: { memory: mem },
        };
    }

    if (toolName === "draftStructuredDocument") {
        const brief = String(args.brief || "").trim();
        const docType = String(args.docType || "report").trim();
        const title = String(args.title || `${docType} draft`).slice(0, 200);
        if (!brief) {
            return { success: false, tool: toolName, error: "brief required" };
        }
        if (!openai) {
            const markdown = `# ${title}\n\n(Demo — set OPENAI_API_KEY for full drafting.)\n\n${brief}`;
            return {
                success: true,
                tool: toolName,
                message: "Template draft only in demo mode.",
                data: { title, docType, markdown, mode: "template" },
            };
        }
        const entitlements = await getConsumerEntitlements(ctx.uid).catch(() => null);
        const policy = resolvePersonalSarahModelPolicy({ entitlements });
        const { maxCompletionTokens } = policy;
        const route = resolveHybridModelRoute({
            module: HYBRID_MODULE.PERSONAL_SARAH,
            taskKind: "document_draft",
            message: brief,
            modelPolicy: policy,
            minIntelligenceTier: INTELLIGENCE_TIER.EVERYDAY,
        });
        const res = await openai.chat.completions.create({
            model: route.modelId,
            max_tokens: Math.min(maxCompletionTokens, 3500),
            messages: [
                {
                    role: "system",
                    content:
                        "You are Sarah drafting a professional document. Return JSON: " +
                        '{ "markdown": string, "summary": string (max 300 chars) }. Use clear headings. Match requested tone.',
                },
                {
                    role: "user",
                    content: `Type: ${docType}\nTitle: ${title}\nBrief:\n${brief.slice(0, 8000)}`,
                },
            ],
            response_format: { type: "json_object" },
        });
        recordPersonalSarahModelCall({
            model: route.modelId,
            modelTier: policy.tier,
            usage: res.usage,
            capabilityModule: HYBRID_MODULE.PERSONAL_SARAH,
        });
        let parsed = {};
        try {
            parsed = JSON.parse(res.choices[0]?.message?.content || "{}");
        } catch {
            parsed = {};
        }
        const markdown = String(parsed.markdown || `# ${title}\n\n${brief}`).slice(0, 24_000);
        const summary = String(parsed.summary || "").slice(0, 400);
        return {
            success: true,
            tool: toolName,
            message: summary || `Draft ready: ${title}`,
            data: { title, docType, markdown, summary, mode: "openai" },
        };
    }

    return { success: false, tool: toolName, error: `Unknown PSI tool: ${toolName}` };
}