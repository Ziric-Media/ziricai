/**
 * Level 1 — seed any college institutional KB pack into a tenant (Level 2 content).
 */
import { getCompany } from "../tenants/companyService.js";
import { ensureKnowledgeBase, saveKnowledgeDocument } from "../tenants/knowledgeService.js";
import { getDefaultAiEmployee, updateAiEmployee } from "../tenants/aiEmployeeService.js";
import { getCollegeKbPack, resolveCollegeKbPackForCompany } from "./collegeKbPackRegistry.js";

/**
 * @param {string} companyId
 * @param {{ packId?: string, source?: string }} [options]
 */
export async function seedCollegeInstitutionKnowledge(companyId, options = {}) {
    const company = await getCompany(companyId);
    if (!company) {
        throw Object.assign(new Error(`Company not found: ${companyId}`), { code: "COMPANY_NOT_FOUND" });
    }

    const pack =
        (options.packId && getCollegeKbPack(options.packId)) ||
        resolveCollegeKbPackForCompany(companyId);
    if (!pack) {
        throw Object.assign(new Error(`No college KB pack for tenant: ${companyId}`), {
            code: "COLLEGE_KB_PACK_NOT_FOUND",
        });
    }

    const agent = await getDefaultAiEmployee(companyId).catch(() => null);
    const kbId = agent?.knowledgeBaseId || company.knowledgeBaseId || `kb-${companyId}`;
    await ensureKnowledgeBase(companyId, kbId);

    const source = options.source || `college-kb-seed:${pack.id}`;
    let written = 0;
    for (const doc of pack.documents) {
        await saveKnowledgeDocument({
            companyId,
            knowledgeBaseId: kbId,
            id: doc.id,
            title: doc.title,
            category: doc.category,
            type: doc.type,
            content: doc.content,
            source,
        });
        written += 1;
    }

    let agentId = null;
    if (agent?.id) {
        agentId = agent.id;
        await updateAiEmployee(companyId, agentId, {
            systemPrompt: pack.systemPrompt,
            roleLabel: agent.roleLabel || "College admissions & information",
            knowledgeBaseId: kbId,
        });
    }

    return {
        companyId,
        packId: pack.id,
        version: pack.version,
        documents: written,
        agentId,
        knowledgeBaseId: kbId,
    };
}