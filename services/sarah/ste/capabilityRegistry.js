/**
 * STE-01 — Capability & connector registry (single task infrastructure).
 */
import { executionModeForTask } from "../personal/personalSarahTaskExecution.js";

/** @type {Record<string, object>} */
export const CAPABILITY_REGISTRY = {
    "artifact.v1": {
        id: "artifact.v1",
        label: "Review artifact",
        category: "core",
        description: "ST-05 markdown artifact for user review.",
        requiresUserApproval: false,
    },
    "document.report.v1": {
        id: "document.report.v1",
        label: "Document report",
        category: "document",
        description: "Structured report deliverable (markdown file) for download.",
        requiresUserApproval: false,
        producesFile: true,
    },
    "research.v1": {
        id: "research.v1",
        label: "Research pass",
        category: "research",
        description: "Open-web research and SDP-04 markdown draft for PDF export.",
        requiresUserApproval: false,
    },
    "document.research.pdf.v1": {
        id: "document.research.pdf.v1",
        label: "Research PDF",
        category: "document",
        description: "Validated research_report PDF linked to this task (Sarah Document Studio).",
        requiresUserApproval: false,
        producesFile: true,
    },
    "study.assist.v1": {
        id: "study.assist.v1",
        label: "Study assistance",
        category: "education",
        description: "Learning support with academic integrity guardrails.",
        integrityPolicy: "support_learning",
        requiresUserApproval: false,
    },
    "commerce.order.v1": {
        id: "commerce.order.v1",
        label: "Order preparation",
        category: "commerce",
        description: "Compare options and prepare an order draft — no purchase without approval.",
        externalSubmit: true,
        requiresUserApproval: true,
    },
    "payment.prepare.v1": {
        id: "payment.prepare.v1",
        label: "Payment preparation",
        category: "payment",
        financial: true,
        description: "Prepare payee and amount — never auto-charge.",
        requiresUserApproval: true,
    },
    "booking.prepare.v1": {
        id: "booking.prepare.v1",
        label: "Booking preparation",
        category: "booking",
        description: "Shortlist booking options for user confirmation.",
        externalSubmit: true,
        requiresUserApproval: true,
    },
};

const MODE_TO_CAPABILITY = {
    research: "research.v1",
    draft: "document.report.v1",
    booking: "booking.prepare.v1",
    payment: "payment.prepare.v1",
    application: "artifact.v1",
    delegate: "artifact.v1",
    assist: "artifact.v1",
};

/**
 * @param {object} task
 * @returns {string[]}
 */
export function resolveCapabilityIdsForTask(task) {
    const mode = executionModeForTask(task);
    const primary = MODE_TO_CAPABILITY[mode] || "artifact.v1";
    const ids = [primary];
    if (task?.domain === "study" || task?.meta?.sarahStudy) {
        ids.unshift("study.assist.v1");
    }
    if (primary === "research.v1") {
        if (task?.meta?.sdpResearchPdf === false) return ids;
        return [...ids, "document.research.pdf.v1"];
    }
    if (primary === "document.report.v1") return ids;
    return [...new Set(ids)];
}

export function getCapability(capabilityId) {
    return CAPABILITY_REGISTRY[String(capabilityId || "").trim()] || null;
}

export function listCapabilities() {
    return Object.values(CAPABILITY_REGISTRY).map((c) => ({
        id: c.id,
        label: c.label,
        category: c.category,
        description: c.description,
        financial: Boolean(c.financial),
        requiresUserApproval: Boolean(c.requiresUserApproval || c.externalSubmit),
    }));
}