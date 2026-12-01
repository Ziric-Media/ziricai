/**
 * Company Sarah — college / FET institution chat (Rosetec-first, reusable).
 */
import { listKnowledgeDocuments } from "../tenants/knowledgeService.js";
import { retrieveAgentKnowledgeContext } from "../ai-core/aiCoreBridge.js";
import { getDefaultAiEmployee } from "../tenants/aiEmployeeService.js";
import { ROSTEC_KB_DOCUMENTS, ROSTEC_SARAH_SYSTEM_PROMPT } from "../storage/rostecCollegeKnowledge.js";
import { isCollegeInstitutionCompany } from "./collegeInstitutionPreset.js";
import { getCompany } from "../tenants/companyService.js";

export { ROSTEC_SARAH_SYSTEM_PROMPT as COLLEGE_SARAH_SYSTEM_PROMPT };

const ANCHOR_DOC_IDS = [
    "rostec-prg-rust-001",
    "rostec-fee-rust-001",
    "rostec-adm-rust-001",
    "rostec-cam-001",
    "rostec-reg-001",
];

export const COLLEGE_RECEPTION_CHAT_RULES = `COLLEGE RECEPTION (Rustenburg pilot)
- Answer from COMPANY KNOWLEDGE below — especially ROSTEC-PRG-RUST-001 for programmes/subjects/courses.
- Provisional programme lists: say they are from the Rustenburg application form and need admissions confirmation for intake, accreditation and space.
- Provisional fees (ROSTEC-FEE-RUST-001): summarise only with "confirm with admissions before paying" — never instruct payment or quote as final billing.
- Never invent programmes, fees, timetables or attendance thresholds.
- Guide application in Sarah App (Discover My College) but never approve admission.
- Distinguish Rostec Technical FET College from Rosetec College of Health Sciences when relevant.`;

/**
 * @param {string} text
 */
export function expandCollegeKnowledgeQuery(text) {
    const q = String(text || "").toLowerCase();
    const parts = [text];
    if (/\b(subject|subjects|course|courses|programme|program|qualification|study|offer|field)\b/.test(q)) {
        parts.push("programmes qualifications ROSTEC-PRG-RUST engineering business health national certificate");
    }
    if (/\b(fee|fees|cost|pay|tuition|registration|admission)\b/.test(q)) {
        parts.push("fees ROSTEC-FEE-RUST registration tuition admission");
    }
    if (/\b(apply|admission|register|document|matric)\b/.test(q)) {
        parts.push("admissions ROSTEC-ADM-RUST checklist documents");
    }
    if (/\b(campus|address|location|rustenburg|phone|contact)\b/.test(q)) {
        parts.push("campus Rustenburg address telephone ROSTEC-CAM");
    }
    if (/\b(college|rostec|about)\b/.test(q)) {
        parts.push("Rosetec institutional about campus");
    }
    return parts.join(" ");
}

/**
 * Strong KB bundle for college chat — search + anchor documents when match is thin.
 * @param {string} companyId
 * @param {string} text
 */
export async function retrieveCollegeInstitutionKnowledge(companyId, text) {
    const agent = await getDefaultAiEmployee(companyId).catch(() => null);
    const expanded = expandCollegeKnowledgeQuery(text);
    const bundle = await retrieveAgentKnowledgeContext(companyId, expanded, agent).catch(() => ({
        agent,
        context: "",
        sources: [],
    }));

    const searchOpts = { limit: 8, knowledgeBaseId: bundle.knowledgeBaseId };
    const { searchKnowledgeForQuery } = await import("../tenants/knowledgeService.js");
    const wide = await searchKnowledgeForQuery(companyId, expanded, searchOpts).catch(() => ({
        context: "",
        sources: [],
        documents: [],
    }));

    let context = wide.context || bundle.context || "";
    if (context.length < 400) {
        const docs = await listKnowledgeDocuments(companyId, { limit: 80, knowledgeBaseId: bundle.knowledgeBaseId });
        const anchors = docs.filter((d) => ANCHOR_DOC_IDS.includes(String(d.id || "")));
        const anchorBlock = anchors
            .map((d) => `### ${d.title || d.id}\n${String(d.content || "").slice(0, 3200)}`)
            .join("\n\n");
        if (anchorBlock) {
            context = [anchorBlock, context].filter(Boolean).join("\n\n---\n\n");
        }
    }

    if (context.length < 400 && isCollegeInstitutionCompany(companyId)) {
        const staticAnchors = ROSTEC_KB_DOCUMENTS.filter((d) =>
            ANCHOR_DOC_IDS.includes(String(d.id || ""))
        );
        const staticBlock = staticAnchors
            .map((d) => `### ${d.title || d.id}\n${String(d.content || "").slice(0, 3200)}`)
            .join("\n\n");
        if (staticBlock) {
            context = [staticBlock, context].filter(Boolean).join("\n\n---\n\n");
        }
    }

    return { ...bundle, context, agent };
}

/**
 * @param {string} companyId
 */
export async function shouldRunCollegeInstitutionReceptionChat(companyId) {
    const company = await getCompany(companyId).catch(() => null);
    return isCollegeInstitutionCompany(companyId, company);
}

export function buildCollegeCompanySarahGreeting(preferredName, companyName) {
    const name = preferredName || "there";
    return (
        `Hello ${name}! I'm Sarah from ${companyName}.\n\n` +
        `I can help with **programmes at Rustenburg** (provisional list — admissions confirms what's running), **how to apply**, **fees guidance**, and **campus contacts**.\n\n` +
        `What would you like to know?`
    );
}