/**
 * When the user approves a document but produceDocumentPdf did not succeed, draft + PDF in one server pass.
 */
import { createPersonalSarahPdfDeliverable } from "../../users/personalSarahDeliverableService.js";
import { recordPersonalSarahModelCall } from "../personal/personalSarahTurnUsage.js";

/**
 * @param {string} message
 * @param {{ role: string, content: string }[]} history
 */
export function shouldRecoverDocumentPdfAfterApproval(message, history, actions) {
    if (actions.some((a) => a.tool === "produceDocumentPdf" && a.success)) return false;
    const lower = String(message || "").trim().toLowerCase();
    if (!/\b(go ahead|yes|please do|proceed|generate|make (it|the pdf)|create (it|the pdf)|do it)\b/.test(lower)) {
        return false;
    }
    const recent = [
        ...history.slice(-6).map((t) => String(t.content || "")),
        String(message || ""),
    ].join("\n");
    return /\b(proposal|report|document|pdf|outline|business plan|mission|executive summary)\b/i.test(recent);
}

/**
 * @param {object} input
 */
export async function recoverDocumentPdfAfterApproval(input) {
    const { openai, ctx, message, history, modelId, maxCompletionTokens } = input;
    if (!openai || !ctx?.uid) return null;

    const transcript = history
        .slice(-10)
        .map((t) => `${t.role === "assistant" ? "Sarah" : "User"}: ${String(t.content || "").slice(0, 4000)}`)
        .join("\n\n");

    const res = await openai.chat.completions.create({
        model: modelId,
        max_tokens: Math.min(maxCompletionTokens || 4096, 4096),
        response_format: { type: "json_object" },
        messages: [
            {
                role: "system",
                content:
                    "The user approved generating a formal document discussed in chat. " +
                    "Return JSON: { \"docType\": string (proposal|report|business_plan|letter|other), " +
                    "\"title\": string, \"summary\": string (max 280 chars), \"markdown\": string (full document with ## headings) }. " +
                    "Use the conversation outline; write complete professional prose.",
            },
            {
                role: "user",
                content: `Latest user message: ${String(message || "").slice(0, 500)}\n\nConversation:\n${transcript.slice(0, 24_000)}`,
            },
        ],
    });
    recordPersonalSarahModelCall({
        model: modelId,
        usage: res.usage,
        round: "document_recovery",
    });

    let parsed = {};
    try {
        parsed = JSON.parse(res.choices[0]?.message?.content || "{}");
    } catch {
        return null;
    }

    const title = String(parsed.title || "Document").trim().slice(0, 200);
    const docType = String(parsed.docType || "proposal").trim().slice(0, 48);
    const markdown = String(parsed.markdown || "").trim();
    const summary = String(parsed.summary || "").trim().slice(0, 500);
    if (!markdown || markdown.length < 80) {
        return null;
    }

    try {
        const deliverable = await createPersonalSarahPdfDeliverable(ctx.uid, {
            title,
            docType,
            markdown,
            summary,
            sessionId: ctx.sessionId || null,
        });
        return {
            action: {
                success: true,
                tool: "produceDocumentPdf",
                recovered: true,
                message: `PDF ready: ${title}`,
                data: { deliverable },
            },
            reply: `Here is your **${title}** — scroll the Writing card to review, tap **Edit** for changes, or **Download PDF** / **Word** when you're happy.`,
        };
    } catch (err) {
        console.error("[sdp] recoverDocumentPdfAfterApproval failed", err?.code, err?.message);
        return {
            action: {
                success: false,
                tool: "produceDocumentPdf",
                recovered: true,
                error: err.message || "PDF recovery failed",
                code: err.code || "SDP_RECOVERY_FAILED",
            },
            reply: null,
        };
    }
}