/**
 * SC-03 — Realtime session instructions (Personal + Company).
 */
import { buildPersonalSarahSystemPrompt, buildPersonalSarahContext } from "../personal/personalSarahContext.js";
import { buildCompanyReceptionContext } from "../network/companyReceptionContext.js";
import { COMPANY_SARAH_SALES_AGENT_RULES } from "../company/companySarahSalesAgentGuidance.js";

const CALL_DISCIPLINE = `You are in a live voice call in the Sarah App.
- Speak naturally in short, conversational sentences.
- When the user talks, stop speaking immediately and listen until they finish; only then respond.
- Never talk over the user; brief pauses are fine — do not fill silence while they may still be speaking.
- Do not read URLs aloud or cite website names unless essential.
- For documents, PDFs, payments, or long research, suggest continuing in Sarah chat after the call.
- Never claim you saved a recording; only a text transcript may be saved if the user consented.`;

/**
 * @param {{ uid: string, profile?: object }} ctx
 */
export async function buildPersonalCallInstructions(ctx) {
    const profile = ctx.profile || {};
    let base = "";
    try {
        const personalCtx = await buildPersonalSarahContext({
            uid: ctx.uid,
            consumerProfile: profile,
        });
        base = buildPersonalSarahSystemPrompt({
            ...personalCtx,
            entitlements: ctx.entitlements,
        });
    } catch {
        base = "You are Personal Sarah, a helpful adviser for this user.";
    }
    return `${base}\n\n${CALL_DISCIPLINE}\n\nThis is Personal Sarah (not a company reception line).`;
}

/**
 * @param {{ uid: string, companyId: string, profile?: object, companyName?: string }} ctx
 */
export async function buildCompanyCallInstructions(ctx) {
    const companyId = String(ctx.companyId || "").trim();
    const name = ctx.companyName || "the organisation";
    let receptionBlock = "";
    try {
        const reception = await buildCompanyReceptionContext(companyId, ctx.uid, {
            consumerDisplayName:
                ctx.profile?.preferredName ||
                ctx.profile?.firstName ||
                ctx.profile?.displayName ||
                "Guest",
        });
        receptionBlock = `Company: ${reception.companyName || name}. Channel: Sarah App voice call.`;
    } catch {
        receptionBlock = `Company: ${name}.`;
    }
    return [
        `You are Company Sarah representing ${name} on a live voice call.`,
        receptionBlock,
        "Answer as reception: helpful, professional, tenant-scoped only.",
        "When they ask about buying, enrolling, or choosing an offering, be a warm consultative sales agent — benefits, fit, and a clear next step — without inventing facts.",
        COMPANY_SARAH_SALES_AGENT_RULES,
        "Do not reference other companies or the user's unrelated personal data.",
        CALL_DISCIPLINE,
    ].join("\n\n");
}