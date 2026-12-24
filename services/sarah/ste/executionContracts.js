/**
 * STE-01 — shared execution lifecycle and deliverable contracts.
 */
export const STE_LIFECYCLE = {
    DRAFT: "draft",
    PLANNED: "planned",
    AWAITING_APPROVAL: "awaiting_approval",
    RUNNING: "running",
    AWAITING_REVIEW: "awaiting_review",
    AWAITING_PAYMENT_APPROVAL: "awaiting_payment_approval",
    SUBMITTED_EXTERNAL: "submitted_pending_external",
    COMPLETED: "completed",
    FAILED: "failed",
    CANCELLED: "cancelled",
};

/** Maps legacy task lifecycle strings to STE lifecycle. */
export function normalizeSteLifecycle(task) {
    const lc = String(task?.lifecycleState || "").toLowerCase();
    if (lc === "awaiting_approval") return STE_LIFECYCLE.AWAITING_APPROVAL;
    if (lc === "awaiting_review") return STE_LIFECYCLE.AWAITING_REVIEW;
    if (lc === "submitted_pending_external") return STE_LIFECYCLE.SUBMITTED_EXTERNAL;
    if (task?.status === "completed") return STE_LIFECYCLE.COMPLETED;
    if (task?.status === "cancelled") return STE_LIFECYCLE.CANCELLED;
    if (task?.sarahPhase === "working") return STE_LIFECYCLE.RUNNING;
    return STE_LIFECYCLE.PLANNED;
}

/**
 * @param {object} input
 * @returns {object}
 */
export function normalizeDeliverable(input = {}) {
    const id = String(input.id || input.deliverableId || `del-${Date.now()}`).trim();
    return {
        id,
        kind: String(input.kind || input.type || "artifact").slice(0, 32),
        format: String(input.format || "markdown").slice(0, 16),
        title: String(input.title || "Deliverable").slice(0, 200),
        fileName: input.fileName ? String(input.fileName).slice(0, 120) : null,
        body: input.body != null ? String(input.body) : "",
        status: String(input.status || "draft").slice(0, 24),
        capabilityId: input.capabilityId ? String(input.capabilityId) : null,
        createdAt: input.createdAt || new Date().toISOString(),
        approvedAt: input.approvedAt || null,
        meta: input.meta && typeof input.meta === "object" ? input.meta : {},
    };
}

export function deliverableFromLegacyArtifact(artifact, capabilityId = "artifact.v1") {
    if (!artifact) return null;
    return normalizeDeliverable({
        id: `del-${artifact.createdAt || Date.now()}`,
        kind: artifact.type || "artifact",
        format: "markdown",
        title: artifact.title,
        body: artifact.body,
        status: artifact.status || "draft",
        capabilityId,
        createdAt: artifact.createdAt,
        approvedAt: artifact.approvedAt,
    });
}