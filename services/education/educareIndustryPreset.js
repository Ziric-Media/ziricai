/**
 * Educare / school tenant detection for Company Sarah routing.
 */
import { EDUCARE_COMPANY_ID } from "./educareDefaults.js";

/** St Augustine school tenant (admission chat without full Educare pack). */
const ST_AUGUSTINE_COMPANY_ID = "st-augustine";
import { schoolRequiresVerifiedGuardians } from "./schoolGuardianService.js";
import { isCollegeInstitutionCompany } from "./collegeInstitutionPreset.js";
import { getPortalCompanyAsync } from "../portal/portalDemo.js";

/**
 * @param {string} companyId
 * @param {object|null} [company]
 */
export function isEducareSchoolCompany(companyId, company = null) {
    if (isCollegeInstitutionCompany(companyId, company)) return false;
    if (companyId === EDUCARE_COMPANY_ID) return true;
    return schoolRequiresVerifiedGuardians(company);
}

function isSchoolAdmissionChatTenant(companyId, company) {
    if (isCollegeInstitutionCompany(companyId, company)) return false;
    if (!company) return companyId === ST_AUGUSTINE_COMPANY_ID;
    if (companyId === ST_AUGUSTINE_COMPANY_ID) return true;
    if (company.settings?.education?.admissionsEnabled !== true) return false;
    const org = String(company.organisationType || "").toLowerCase();
    return org === "school" || Boolean(company.settings?.education?.schoolType);
}

/**
 * @param {string} companyId
 */
export async function shouldRunEducareSchoolChat(companyId) {
    if (isCollegeInstitutionCompany(companyId)) return false;
    const company = await getPortalCompanyAsync(companyId).catch(() => null);
    const record = company?.company || company;
    if (isEducareSchoolCompany(companyId, record)) return true;
    return isSchoolAdmissionChatTenant(companyId, record);
}