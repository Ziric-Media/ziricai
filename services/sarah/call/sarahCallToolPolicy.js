/**
 * SC-01J — Explicit Sarah Call tool allowlists (read-biased; no payments / writes).
 */
export const SARAH_CALL_PERSONAL_TOOLS = Object.freeze([
    "listKnowledgeSections",
    "readKnowledgeSection",
    "searchMyKnowledge",
    "listKnowledgeDocuments",
    "readKnowledgeDocument",
    "fetchSarahNewsHeadlines",
    "recallWorldContext",
    "summarizeCompanyConversation",
]);

/** Consumer Company Sarah — public reception tools only. */
export const SARAH_CALL_COMPANY_TOOLS = Object.freeze(["platformHelp", "searchCompanyKnowledge"]);

export function isSarahCallToolAllowedForScope(toolName, scope) {
    const name = String(toolName || "").trim();
    if (!name) return false;
    if (scope === "company") return SARAH_CALL_COMPANY_TOOLS.includes(name);
    return SARAH_CALL_PERSONAL_TOOLS.includes(name);
}

/** @deprecated use isSarahCallToolAllowedForScope */
export function isSarahCallToolOnAllowlist(toolName) {
    return (
        SARAH_CALL_PERSONAL_TOOLS.includes(toolName) || SARAH_CALL_COMPANY_TOOLS.includes(toolName)
    );
}