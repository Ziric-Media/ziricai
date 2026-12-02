/**
 * Company Sarah — college / FET institution chat (Rosetec-first, reusable).
 */
import { listKnowledgeDocuments } from "../tenants/knowledgeService.js";
import { retrieveAgentKnowledgeContext } from "../ai-core/aiCoreBridge.js";
import { getDefaultAiEmployee } from "../tenants/aiEmployeeService.js";
import { ROSTEC_SARAH_SYSTEM_PROMPT } from "../storage/rostecCollegeKnowledge.js";
import { isCollegeInstitutionCompany } from "./collegeInstitutionPreset.js";
import { resolveCollegeKbPackForCompany } from "./collegeKbPackRegistry.js";
import { getCompany } from "../tenants/companyService.js";

export { ROSTEC_SARAH_SYSTEM_PROMPT as COLLEGE_SARAH_SYSTEM_PROMPT };

const DEFAULT_COLLEGE_ANCHOR_DOC_IDS = [
    "rostec-prg-rust-001",
    "rostec-fee-rust-001",
    "rostec-adm-rust-001",
    "rostec-cam-001",
    "rostec-reg-001",
];

function collegeAnchorDocIds(companyId) {
    return resolveCollegeKbPackForCompany(companyId)?.anchorDocIds || DEFAULT_COLLEGE_ANCHOR_DOC_IDS;
}

function collegePackDocuments(companyId) {
    return resolveCollegeKbPackForCompany(companyId)?.documents || [];
}

export const COLLEGE_SARAH_FORMAT_RULES = `SARAH APP REPLY FORMAT (mandatory)
- Write in Markdown: **bold** for section titles, campus name, programme category names, and important warnings.
- Use bullet lists (- ) for every course name, fee line, and payment term — never bury catalogues or fee tables in a single paragraph.
- Programme / subjects / courses: open with a short **Provisional** disclaimer (1–2 sentences), then list ALL categories from ROSTEC-PRG-RUST-001 with every course under each category (Engineering, Business, Health, National Certificate, Short Courses, Other).
- Fees / costs: open with **Provisional — confirm with admissions before paying**, then show the category fee table AND the subject-count table from ROSTEC-FEE-RUST-001, then payment terms as bullets.
- Mention DHET N1–N3 regulatory caveat (ROSTEC-REG-001) when discussing Engineering N1–N6 or N-level offerings.
- Do not answer with vague "various programmes" — use the detailed lists in COMPANY KNOWLEDGE.
- Keep disclaimers visible; still give the full advertised detail from the Rustenburg Jotform source.`;

export const COLLEGE_RECEPTION_CHAT_RULES = `COLLEGE RECEPTION (Rustenburg pilot)
- Answer from COMPANY KNOWLEDGE below — especially ROSTEC-PRG-RUST-001 for programmes/subjects/courses and ROSTEC-FEE-RUST-001 for fees.
- Provisional programme lists: Rustenburg Jotform application form — admissions must confirm intake, accreditation, space, and N-level regulatory status.
- Provisional fees: figures from the same form — always say admissions must confirm before paying; billing_use FORBIDDEN.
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

function collegeWantsProgrammeDetail(text) {
    return /\b(subject|subjects|course|courses|programme|programs?|qualification|study|offer|catalogue|field of study)\b/i.test(
        String(text || "")
    );
}

function collegeWantsFeeDetail(text) {
    return /\b(fee|fees|cost|pay|tuition|registration|admission|how much|price|pricing)\b/i.test(String(text || ""));
}

const ANCHOR_CHAR_LIMIT = 14_000;

function docBlock(d, limit = ANCHOR_CHAR_LIMIT) {
    return `### ${d.title || d.id}\n${String(d.content || "").slice(0, limit)}`;
}

async function loadAnchorDocuments(companyId, knowledgeBaseId, ids) {
    const want = [...ids];
    if (!want.length) return "";

    const stored = await listKnowledgeDocuments(companyId, { limit: 80, knowledgeBaseId }).catch(() => []);
    const fromStore = want
        .map((id) => stored.find((d) => String(d.id || "") === id))
        .filter(Boolean);

    if (fromStore.length >= want.length) {
        return fromStore.map((d) => docBlock(d)).join("\n\n---\n\n");
    }

    const staticById = new Map(ROSTEC_KB_DOCUMENTS.map((d) => [String(d.id), d]));
    return want
        .map((id) => staticById.get(id))
        .filter(Boolean)
        .map((d) => docBlock(d))
        .join("\n\n---\n\n");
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
        const anchorIds = collegeAnchorDocIds(companyId);
        const anchors = docs.filter((d) => anchorIds.includes(String(d.id || "")));
        const anchorBlock = anchors.map((d) => docBlock(d, 8000)).join("\n\n");
        if (anchorBlock) {
            context = [anchorBlock, context].filter(Boolean).join("\n\n---\n\n");
        }
    }

    if (context.length < 400 && isCollegeInstitutionCompany(companyId)) {
        const anchorIds = collegeAnchorDocIds(companyId);
        const staticAnchors = collegePackDocuments(companyId).filter((d) =>
            anchorIds.includes(String(d.id || ""))
        );
        const staticBlock = staticAnchors.map((d) => docBlock(d, 8000)).join("\n\n");
        if (staticBlock) {
            context = [staticBlock, context].filter(Boolean).join("\n\n---\n\n");
        }
    }

    if (isCollegeInstitutionCompany(companyId)) {
        const priority = new Set();
        const anchorIds = collegeAnchorDocIds(companyId);
        const prg = anchorIds.find((id) => /prg|programme/i.test(id)) || anchorIds[0];
        const fee = anchorIds.find((id) => /fee/i.test(id));
        const reg = anchorIds.find((id) => /reg/i.test(id));
        if (collegeWantsProgrammeDetail(text)) {
            if (prg) priority.add(prg);
            if (reg) priority.add(reg);
        }
        if (collegeWantsFeeDetail(text) && fee) priority.add(fee);
        if (priority.size) {
            const block = await loadAnchorDocuments(companyId, bundle.knowledgeBaseId, [...priority]);
            if (block) {
                context = [block, context].filter(Boolean).join("\n\n---\n\n");
            }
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