/**
 * Sarah App — College / FET Company Sarah (Rosetec institutional KB).
 */
import { askAIWithTools } from "../../openai.js";
import { buildEmployeeSystemPrompt } from "../../ai-core/employeePrompts.js";
import { listAiEmployees } from "../../tenants/aiEmployeeService.js";
import { shouldRunAutomotiveSalesChat } from "./companyReceptionAutomotiveChat.js";
import { shouldRunDentalReceptionChat } from "./companyReceptionDentalChat.js";
import { shouldRunEducareReceptionChat } from "./companyReceptionEducareChat.js";
import { shouldRunSachAccountingReceptionChat } from "./companyReceptionSachAccountingChat.js";
import {
    COMPANY_SARAH_SALES_AGENT_RULES,
    enrichCompanySarahSystemPromptForSalesChat,
} from "./companySarahSalesAgentGuidance.js";
import {
    buildCollegeCompanySarahGreeting,
    COLLEGE_RECEPTION_CHAT_RULES,
    COLLEGE_SARAH_FORMAT_RULES,
    COLLEGE_SARAH_SYSTEM_PROMPT,
    retrieveCollegeInstitutionKnowledge,
    shouldRunCollegeInstitutionReceptionChat,
} from "../../education/collegeInstitutionChatTools.js";
import { SARAH_SOLE_CONTACT_RULES } from "./sarahSoleContactChannelRules.js";

const CHANNEL = "sarah_app";

export { buildCollegeCompanySarahGreeting, shouldRunCollegeInstitutionReceptionChat };

/**
 * @param {string} companyId
 */
export async function shouldRunCollegeReceptionChat(companyId) {
    if (await shouldRunAutomotiveSalesChat(companyId)) return false;
    if (await shouldRunDentalReceptionChat(companyId)) return false;
    if (await shouldRunEducareReceptionChat(companyId)) return false;
    if (await shouldRunSachAccountingReceptionChat(companyId)) return false;
    return shouldRunCollegeInstitutionReceptionChat(companyId);
}

/**
 * @param {object} params
 */
export async function runCompanySarahCollegeTurn(params) {
    const {
        companyId,
        companyName,
        consumerDisplayName,
        consumerProfile = {},
        text,
        history = [],
    } = params;

    const displayName =
        consumerDisplayName ||
        consumerProfile.preferredName ||
        consumerProfile.firstName ||
        consumerProfile.displayName ||
        "Guest";

    const agentRow = await listAiEmployees(companyId).then(
        (rows) => rows.find((e) => e.isDefault) || rows[0] || null
    );

    const knowledgeBundle = await retrieveCollegeInstitutionKnowledge(companyId, text);
    const agent = knowledgeBundle.agent || agentRow;

    const basePrompt = buildEmployeeSystemPrompt({
        companyName,
        roleLabel: agent?.roleLabel || agent?.role || "College admissions & information",
        customPrompt: agent?.systemPrompt || COLLEGE_SARAH_SYSTEM_PROMPT,
    });

    const knowledgeBlock = knowledgeBundle.context
        ? `\n\nCOMPANY KNOWLEDGE (authoritative for this reply — include full programme/fee detail when asked):\n${knowledgeBundle.context.slice(0, 22000)}`
        : "\n\nCOMPANY KNOWLEDGE: empty — tell the user admissions will confirm; do not claim absence of programmes.";

    const channelRules = [
        `CHANNEL: Sarah App consumer chat with ${companyName} (college institution).`,
        SARAH_SOLE_CONTACT_RULES,
        `Visitor display name: ${displayName}.`,
        "Output must render well in Sarah App: Markdown **bold** section headers and - bullet lists.",
        "Never say you have no information if COMPANY KNOWLEDGE contains programme or campus material.",
        "Do not confuse this chat with personal ZiricAI platform support.",
    ].join("\n");

    const chatHistory = history
        .filter((m) => m.role === "user" || m.role === "assistant")
        .slice(-16)
        .map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: String(m.content || "").slice(0, 4000),
        }));

    const aiResult = await askAIWithTools(text, {
        history: chatHistory,
        systemPrompt: enrichCompanySarahSystemPromptForSalesChat(
            `${basePrompt}\n\n${COLLEGE_SARAH_SYSTEM_PROMPT}\n\n${COMPANY_SARAH_SALES_AGENT_RULES}\n\n${COLLEGE_RECEPTION_CHAT_RULES}\n\n${COLLEGE_SARAH_FORMAT_RULES}\n\n${channelRules}${knowledgeBlock}`,
            text
        ),
        tools: [],
        executeTool: async () => ({ ok: false, message: "No tools" }),
        maxToolRounds: 1,
        maxTokens: 1400,
    });

    const weak =
        !aiResult.reply ||
        /^sorry, i couldn't generate a reply/i.test(aiResult.reply) ||
        /^sorry, i'm having trouble/i.test(aiResult.reply);
    const kbFallback =
        weak && knowledgeBundle.context
            ? "Here’s what we have on file for Rustenburg (provisional — admissions confirms intake and accreditation):\n\n" +
              `${knowledgeBundle.context.slice(0, 3500)}\n\n` +
              "Ask admissions to confirm fees and which programmes are running this intake."
            : null;

    return {
        reply:
            (!weak && aiResult.reply) ||
            kbFallback ||
            "I can help with Rustenburg programmes (provisional list), applying, and contacts — what would you like to know?",
    };
}