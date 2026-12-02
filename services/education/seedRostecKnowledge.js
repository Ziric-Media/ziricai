/**
 * Rosetec pilot — thin wrapper around college KB seed (Level 2 pack).
 */
import { ROSTEC_COLLEGE_COMPANY_ID } from "./collegeInstitutionPreset.js";
import { seedCollegeInstitutionKnowledge } from "./seedCollegeInstitutionKnowledge.js";

/** @param {string} [companyId] */
export async function seedRostecKnowledge(companyId = ROSTEC_COLLEGE_COMPANY_ID) {
    return seedCollegeInstitutionKnowledge(companyId, {
        packId: "rostec-institutional-v1",
        source: "rostec-kb-seed",
    });
}