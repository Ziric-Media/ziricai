#!/usr/bin/env node
/**
 * Diagnose Company Sarah routing + KB for rostec-college (run: railway run node scripts/debug-rostec-college-routing.mjs).
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const companyId = process.env.ROSTEC_COMPANY_ID || "rostec-college";

const { getCompany } = await import("../services/tenants/companyService.js");
const { shouldRunCollegeReceptionChat } = await import("../services/sarah/company/companyReceptionCollegeChat.js");
const { shouldRunEducareReceptionChat } = await import("../services/sarah/company/companyReceptionEducareChat.js");
const { shouldRunEducareSchoolChat } = await import("../services/education/educareIndustryPreset.js");
const { retrieveCollegeInstitutionKnowledge } = await import("../services/education/collegeInstitutionChatTools.js");
const { listKnowledgeDocuments } = await import("../services/tenants/knowledgeService.js");
const { getDefaultAiEmployee } = await import("../services/tenants/aiEmployeeService.js");

const company = await getCompany(companyId).catch(() => null);
const agent = await getDefaultAiEmployee(companyId).catch(() => null);
const docs = await listKnowledgeDocuments(companyId, { limit: 5 }).catch(() => []);

const route = {
    companyId,
    companyFound: Boolean(company),
    industry: company?.industry,
    organisationType: company?.organisationType,
    educationSettings: company?.settings?.education,
    educareSchool: await shouldRunEducareSchoolChat(companyId),
    educareReception: await shouldRunEducareReceptionChat(companyId),
    collegeReception: await shouldRunCollegeReceptionChat(companyId),
    agentId: agent?.id,
    agentKb: agent?.knowledgeBaseId,
    docCountSample: docs.length,
    docIds: docs.map((d) => d.id),
};

const kb = await retrieveCollegeInstitutionKnowledge(companyId, "what programmes at rustenburg");
route.knowledgeContextLen = kb.context?.length || 0;
route.knowledgeHasPrg = /ROSTEC-PRG|Engineering/i.test(kb.context || "");

console.log(JSON.stringify(route, null, 2));