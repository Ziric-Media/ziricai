/**
 * College Onboarding Engine — guided steps (Level 1 orchestration, Level 2 configuration).
 * Does not replace manual provision scripts; records checklist state and validates preset wiring.
 */
import { getCompany } from "../tenants/companyService.js";
import { listKnowledgeDocuments } from "../tenants/knowledgeService.js";
import {
    COLLEGE_INDUSTRY_PRESET_ID,
    COLLEGE_INDUSTRY_PRESET_VERSION,
    COLLEGE_ONBOARDING_STEPS,
    COLLEGE_PILOT_REGISTRY,
    defaultCollegeTenantSettings,
    findCollegePilotByCompanyId,
    isCollegeInstitutionCompany,
} from "./collegeIndustryPreset.js";
import { resolveCollegeKbPackForCompany } from "./collegeKbPackRegistry.js";
import { shouldRunCollegeInstitutionReceptionChat } from "./collegeInstitutionChatTools.js";

/**
 * @param {string} [pilotKey]
 */
export function getCollegeOnboardingChecklist(pilotKey = null) {
    return COLLEGE_ONBOARDING_STEPS.map((step) => ({
        ...step,
        pilotKey,
        status: "pending",
    }));
}

/**
 * Read-only validation of tenant against preset expectations (pre-launch).
 * @param {string} companyId
 */
export async function assessCollegeOnboardingReadiness(companyId) {
    const company = await getCompany(companyId).catch(() => null);
    const pilot = findCollegePilotByCompanyId(companyId);
    const kbPack = resolveCollegeKbPackForCompany(companyId);
    const docs = await listKnowledgeDocuments(companyId, { limit: 5 }).catch(() => []);
    const collegeSarah = await shouldRunCollegeInstitutionReceptionChat(companyId).catch(() => false);

    const settings = company?.settings?.education;
    const collegeEnabled = settings?.college?.enabled === true;
    const presetMatch =
        !settings?.college?.industryPresetId ||
        settings.college.industryPresetId === COLLEGE_INDUSTRY_PRESET_ID;

    const checks = [
        {
            id: "tenant_exists",
            ok: Boolean(company),
            detail: company ? companyId : "Company record missing",
        },
        {
            id: "college_preset_flag",
            ok: isCollegeInstitutionCompany(companyId, company),
            detail: "College industry detection",
        },
        {
            id: "college_settings",
            ok: collegeEnabled,
            detail: "settings.education.college.enabled",
        },
        {
            id: "preset_id",
            ok: presetMatch,
            detail: COLLEGE_INDUSTRY_PRESET_ID,
        },
        {
            id: "kb_pack_registered",
            ok: Boolean(kbPack),
            detail: kbPack?.id || "No KB pack — register in collegeKbPackRegistry",
        },
        {
            id: "kb_seeded",
            ok: docs.length > 0,
            detail: `${docs.length}+ knowledge documents`,
        },
        {
            id: "company_sarah_college_route",
            ok: collegeSarah,
            detail: "Company Sarah college reception",
        },
    ];

    const blockers = checks.filter((c) => !c.ok);
    return {
        companyId,
        pilotKey: pilot?.pilotKey || null,
        acceptanceGate: pilot?.acceptanceGate || null,
        presetProductionReady: pilot?.presetProductionReady ?? null,
        industryPresetId: COLLEGE_INDUSTRY_PRESET_ID,
        industryPresetVersion: COLLEGE_INDUSTRY_PRESET_VERSION,
        steps: getCollegeOnboardingChecklist(pilot?.pilotKey),
        checks,
        readyForPilotUat: blockers.length === 0,
        blockers: blockers.map((b) => b.id),
    };
}

export function describeCollegePresetForOperators() {
    return {
        presetId: COLLEGE_INDUSTRY_PRESET_ID,
        presetVersion: COLLEGE_INDUSTRY_PRESET_VERSION,
        pilots: Object.values(COLLEGE_PILOT_REGISTRY),
        defaultSettingsTemplate: defaultCollegeTenantSettings(),
        onboardingSteps: COLLEGE_ONBOARDING_STEPS,
    };
}