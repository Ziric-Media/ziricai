/**
 * SDP-02 — document-type templates (cover, accents, table chrome).
 */

/** @typedef {{ cover: boolean, label: string, accent: string, tableHeaderBg: string, confidentiality?: boolean, bodyTitleOnCoverOnly?: boolean }} SdpTemplate */

/** @type {Record<string, SdpTemplate>} */
const TEMPLATES = {
    research_report: {
        cover: true,
        label: "Research Report",
        accent: "#4a3f8c",
        tableHeaderBg: "#4a3f8c",
        bodyTitleOnCoverOnly: true,
    },
    report: {
        cover: true,
        label: "Report",
        accent: "#4a3f8c",
        tableHeaderBg: "#5b4bb8",
    },
    formal_report: {
        cover: true,
        label: "Formal Report",
        accent: "#3d3d56",
        tableHeaderBg: "#3d3d56",
    },
    proposal: {
        cover: true,
        label: "Proposal",
        accent: "#2d6a4f",
        tableHeaderBg: "#2d6a4f",
        confidentiality: true,
    },
    business_plan: {
        cover: true,
        label: "Business Plan",
        accent: "#1b4332",
        tableHeaderBg: "#1b4332",
        confidentiality: true,
    },
    company_profile: {
        cover: true,
        label: "Company Profile",
        accent: "#1d4e89",
        tableHeaderBg: "#1d4e89",
    },
    feasibility_study: {
        cover: true,
        label: "Feasibility Study",
        accent: "#5c4d7d",
        tableHeaderBg: "#5c4d7d",
    },
    project_plan: {
        cover: true,
        label: "Project Plan",
        accent: "#0f4c5c",
        tableHeaderBg: "#0f4c5c",
    },
    policy: {
        cover: true,
        label: "Policy & Procedures",
        accent: "#5c4033",
        tableHeaderBg: "#5c4033",
        confidentiality: true,
    },
    letter: {
        cover: false,
        label: "Formal Letter",
        accent: "#4a3f8c",
        tableHeaderBg: "#6d6d7a",
    },
    educational: {
        cover: true,
        label: "Educational Document",
        accent: "#7c3aed",
        tableHeaderBg: "#7c3aed",
    },
    other: {
        cover: true,
        label: "Document",
        accent: "#4a3f8c",
        tableHeaderBg: "#5b4bb8",
    },
};

const DEFAULT_TEMPLATE = TEMPLATES.report;

/**
 * @param {string} docType
 * @returns {SdpTemplate}
 */
export function resolveSdpDocumentTemplate(docType) {
    const key = String(docType || "report")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_");
    return { ...DEFAULT_TEMPLATE, ...(TEMPLATES[key] || DEFAULT_TEMPLATE) };
}

export const SDP_TABLE_THEME = {
    border: "#c8c8d4",
    body: "#1a1a1f",
    rowStripe: "#f6f6fa",
};