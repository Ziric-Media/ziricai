/**
 * Seed Rosetec institutional Knowledge Centre + refresh Company Sarah system prompt.
 */
import { ROSTEC_COLLEGE_COMPANY_ID } from "./collegeInstitutionPreset.js";
import {
    ROSTEC_KB_DOCUMENTS,
    ROSTEC_KB_VERSION,
    ROSTEC_SARAH_SYSTEM_PROMPT,
} from "../storage/rostecCollegeKnowledge.js";
import { getCompany } from "../tenants/companyService.js";
import { ensureKnowledgeBase, saveKnowledgeDocument } from "../tenants/knowledgeService.js";
import { getDefaultAiEmployee, updateAiEmployee } from "../tenants/aiEmployeeService.js";

/**
 * @param {string} [companyId]
 */
export async function seedRostecKnowledge(companyId = ROSTEC_COLLEGE_COMPANY_ID) {
    const company = await getCompany(companyId);
    if (!company) {
        throw Object.assign(new Error(`Company not found: ${companyId}`), { code: "COMPANY_NOT_FOUND" });
    }

    const agent = await getDefaultAiEmployee(companyId).catch(() => null);
    const kbId = agent?.knowledgeBaseId || company.knowledgeBaseId || `kb-${companyId}`;
    await ensureKnowledgeBase(companyId, kbId);

    let written = 0;
    for (const doc of ROSTEC_KB_DOCUMENTS) {
        await saveKnowledgeDocument({
            companyId,
            knowledgeBaseId: kbId,
            id: doc.id,
            title: doc.title,
            category: doc.category,
            type: doc.type,
            content: doc.content,
            source: "rostec-kb-seed",
        });
        written += 1;
    }

    let agentId = null;
    if (agent?.id) {
        agentId = agent.id;
        await updateAiEmployee(companyId, agentId, {
            systemPrompt: ROSTEC_SARAH_SYSTEM_PROMPT,
            roleLabel: agent.roleLabel || "College admissions & information",
            knowledgeBaseId: kbId,
        });
    }

    return { companyId, version: ROSTEC_KB_VERSION, documents: written, agentId, knowledgeBaseId: kbId };
}