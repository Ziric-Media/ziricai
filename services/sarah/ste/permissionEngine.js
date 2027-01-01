/**
 * STE-01 / STE-05 — consent and approval gates before external or financial actions.
 */
export function requiresExplicitApproval(capability) {
    return Boolean(
        capability?.financial ||
            capability?.externalSubmit ||
            capability?.requiresUserApproval ||
            capability?.category === "payment" ||
            capability?.category === "commerce"
    );
}

export function assertCapabilityAllowed(capability, { userApproved = false } = {}) {
    if (!capability) {
        throw Object.assign(new Error("Unknown capability"), { status: 400, code: "CAPABILITY_UNKNOWN" });
    }
    if (requiresExplicitApproval(capability) && !userApproved) {
        throw Object.assign(
            new Error("This action requires your explicit approval in the task workspace or chat."),
            { status: 403, code: "APPROVAL_REQUIRED" }
        );
    }
}

export function isFinancialCapability(capability) {
    return Boolean(capability?.financial || capability?.category === "payment");
}