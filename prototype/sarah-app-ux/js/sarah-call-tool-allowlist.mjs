/**
 * Mirror of server allowlist in services/sarah/call/sarahCallToolPolicy.js — keep in sync.
 */
export const SARAH_CALL_PERSONAL_TOOLS = Object.freeze([
  'listKnowledgeSections',
  'readKnowledgeSection',
  'searchMyKnowledge',
  'listKnowledgeDocuments',
  'readKnowledgeDocument',
  'fetchSarahNewsHeadlines',
  'recallWorldContext',
  'summarizeCompanyConversation',
]);

export const SARAH_CALL_COMPANY_TOOLS = Object.freeze(['platformHelp', 'searchCompanyKnowledge']);

export function allowedToolNamesForScope(scope) {
  const list = scope === 'company' ? SARAH_CALL_COMPANY_TOOLS : SARAH_CALL_PERSONAL_TOOLS;
  return new Set(list);
}

export function isSarahCallToolAllowedOnClient(toolName, scope) {
  const name = String(toolName || '').trim();
  if (!name) return false;
  return allowedToolNamesForScope(scope).has(name);
}