/**
 * College / FET — Industry Preset (Level 1).
 * Reusable platform identity, tenant settings shape, and education profiles.
 * Institution-specific data (programmes, fees, KB) lives in Level 2 packs — never here.
 */

/** Profiles extending the shared education foundation (future pilots). */
export const COLLEGE_EDUCATION_PROFILES = Object.freeze({
    COLLEGE_FET: "college_fet",
    UNIVERSITY: "university",
    PRIVATE_COLLEGE: "private_college",
    HIGH_SCHOOL: "high_school",
    TVET: "tvet",
    TRAINING_ACADEMY: "training_academy",
});

export const COLLEGE_INDUSTRY_PRESET_ID = "ziricai-education-college-v1";
export const COLLEGE_INDUSTRY_PRESET_VERSION = "1.0.0-rosetec-pilot";

/**
 * Known pilot tenants (Level 2 config references). Platform code must not embed Rosetec programmes/fees.
 */
export const COLLEGE_PILOT_REGISTRY = Object.freeze({
    rostec: Object.freeze({
        pilotKey: "rostec",
        companyId: "rostec-college",
        kbPackId: "rostec-institutional-v1",
        educationProfile: COLLEGE_EDUCATION_PROFILES.COLLEGE_FET,
        label: "Rosetec Technical FET College",
        acceptanceGate: "ROSTEC-06",
        presetProductionReady: false,
    }),
});

export const COLLEGE_ONBOARDING_STEPS = Object.freeze([
    { id: "create_institution", order: 1, title: "Create institution", layer: "L1+L2" },
    { id: "configure_institution", order: 2, title: "Configure institution (brand, campuses, structure)", layer: "L2" },
    { id: "configure_academics", order: 3, title: "Configure academics (programmes, modules, periods)", layer: "L2" },
    { id: "configure_administration", order: 4, title: "Configure administration (admissions, fees, policies)", layer: "L2" },
    { id: "configure_sarah", order: 5, title: "Configure Sarah (Company + Student, institutional KB)", layer: "L1+L2" },
    { id: "activate_students", order: 6, title: "Activate students (My College, identity links)", layer: "L1+L2" },
    { id: "test_and_launch", order: 7, title: "Test and launch (isolation, permissions, acceptance)", layer: "L1" },
]);

/**
 * Default tenant settings applied when provisioning a college (Level 1). Override per institution in L2.
 */
export function defaultCollegeTenantSettings(overrides = {}) {
    const base = {
        education: {
            organisationType: "college",
            industryTag: "education",
            college: {
                enabled: true,
                industryPresetId: COLLEGE_INDUSTRY_PRESET_ID,
                educationProfile: COLLEGE_EDUCATION_PROFILES.COLLEGE_FET,
                pilotCampusId: null,
                pilotProgrammeId: null,
                pilotClassId: null,
            },
            admissionsEnabled: true,
            requireVerifiedGuardians: false,
            studentSelfService: true,
            campusesCatalog: [],
        },
    };
    return deepMergeCollegeSettings(base, overrides);
}

/**
 * @param {string} companyId
 */
export function findCollegePilotByCompanyId(companyId) {
    const id = String(companyId || "").trim();
    return Object.values(COLLEGE_PILOT_REGISTRY).find((p) => p.companyId === id) || null;
}

/**
 * @param {string} companyId
 * @param {object|null} [company]
 */
export function isCollegeInstitutionCompany(companyId, company = null) {
    const id = String(companyId || "").trim();
    if (findCollegePilotByCompanyId(id)) return true;
    if (!company) return false;

    const edu = company.settings?.education;
    if (edu?.college?.enabled === true) return true;
    const org = String(edu?.organisationType || company.organisationType || "").toLowerCase();
    if (org === "college") return true;
    const industry = String(company.industry || "").toLowerCase();
    if (industry === "college" || industry === "fet college") return true;
    return false;
}

/** @deprecated use COLLEGE_PILOT_REGISTRY.rostec.companyId */
export const ROSTEC_COLLEGE_COMPANY_ID = COLLEGE_PILOT_REGISTRY.rostec.companyId;

function deepMergeCollegeSettings(base, patch) {
    if (!patch || typeof patch !== "object") return base;
    const out = { ...base };
    for (const [k, v] of Object.entries(patch)) {
        if (v && typeof v === "object" && !Array.isArray(v) && typeof base[k] === "object") {
            out[k] = deepMergeCollegeSettings(base[k], v);
        } else {
            out[k] = v;
        }
    }
    return out;
}