/**
 * College / FET institution tenant detection (Rosetec pilot first).
 */
export const ROSTEC_COLLEGE_COMPANY_ID = "rostec-college";

/**
 * @param {string} companyId
 * @param {object|null} [company]
 */
export function isCollegeInstitutionCompany(companyId, company = null) {
    const id = String(companyId || "").trim();
    if (id === ROSTEC_COLLEGE_COMPANY_ID) return true;
    if (!company) return false;

    const edu = company.settings?.education;
    if (edu?.college?.enabled === true) return true;
    const org = String(edu?.organisationType || company.organisationType || "").toLowerCase();
    if (org === "college") return true;
    const industry = String(company.industry || "").toLowerCase();
    if (industry === "college" || industry === "fet college") return true;
    return false;
}