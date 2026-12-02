/**
 * Level 2 — per-institution Knowledge Centre packs (programmes, fees, policies).
 * Level 1 college code resolves packs by companyId or kbPackId only.
 */
import { findCollegePilotByCompanyId } from "./collegeIndustryPreset.js";
import {
    ROSTEC_KB_DOCUMENTS,
    ROSTEC_KB_VERSION,
    ROSTEC_SARAH_SYSTEM_PROMPT,
} from "../storage/rostecCollegeKnowledge.js";

/** @type {Record<string, { id: string, version: string, systemPrompt: string, documents: object[], anchorDocIds?: string[] }>} */
const PACKS = Object.freeze({
    "rostec-institutional-v1": Object.freeze({
        id: "rostec-institutional-v1",
        version: ROSTEC_KB_VERSION,
        systemPrompt: ROSTEC_SARAH_SYSTEM_PROMPT,
        documents: ROSTEC_KB_DOCUMENTS,
        anchorDocIds: [
            "rostec-prg-rust-001",
            "rostec-fee-rust-001",
            "rostec-adm-rust-001",
            "rostec-cam-001",
            "rostec-reg-001",
        ],
    }),
});

/**
 * @param {string} packId
 */
export function getCollegeKbPack(packId) {
    return PACKS[packId] || null;
}

/**
 * @param {string} companyId
 */
export function resolveCollegeKbPackForCompany(companyId) {
    const pilot = findCollegePilotByCompanyId(companyId);
    if (pilot?.kbPackId) return getCollegeKbPack(pilot.kbPackId);
    const eduPack = null; // Future: company.settings.education.college.kbPackId
    return eduPack ? getCollegeKbPack(eduPack) : null;
}

export function listRegisteredCollegeKbPacks() {
    return Object.keys(PACKS);
}