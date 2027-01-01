/** Portal API client — tenant-scoped backend endpoints (cached via dataService where applicable). */

import { apiRequest } from '../shared/apiRequest.js';
import {
  fetchPortalCompany,
  fetchPortalTeam,
  fetchPortalUsage,
  fetchPortalActivity,
  fetchPortalDashboard,
  fetchPortalNotifications,
  fetchConversations as fetchConversationsCached,
  prefetchHub,
  getHubData,
  invalidateHub,
  invalidateAllPortalCache,
} from './core/dataService.js';

export {
  fetchPortalCompany,
  fetchPortalTeam,
  fetchPortalUsage,
  fetchPortalActivity,
  fetchPortalDashboard,
  fetchPortalNotifications,
  prefetchHub,
  getHubData,
  invalidateHub,
  invalidateAllPortalCache,
};

async function request(path, options = {}) {
  return apiRequest(path, options);
}

export async function fetchPortalHub(companyId) {
  return getHubData(companyId);
}

export async function fetchPortalAnalytics(companyId) {
  return request(`/api/analytics/dashboard/${encodeURIComponent(companyId)}`);
}

export async function fetchAnalyticsEvents(companyId, { limit = 50, cursor, type } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set('cursor', cursor);
  if (type) params.set('type', type);
  return request(`/api/analytics/events/${encodeURIComponent(companyId)}?${params}`);
}

export async function fetchPopularQuestions(companyId, limit = 10) {
  return request(`/api/analytics/popular-questions/${encodeURIComponent(companyId)}?limit=${limit}`);
}

export async function fetchAutomations(companyId) {
  return request(`/api/automations/${encodeURIComponent(companyId)}`);
}

export async function fetchAutomationRuns(companyId, limit = 20) {
  return request(`/api/automations/${encodeURIComponent(companyId)}/runs?limit=${limit}`);
}

export async function runAutomation(companyId, workflowId, payload = {}) {
  return request(`/api/automations/${encodeURIComponent(companyId)}/${encodeURIComponent(workflowId)}/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function fetchKnowledge(companyId) {
  const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : '';
  return request(`/api/knowledge${qs}`);
}

export async function fetchKnowledgeDocuments(companyId, { knowledgeBaseId } = {}) {
  const params = new URLSearchParams();
  if (knowledgeBaseId) params.set('knowledgeBaseId', knowledgeBaseId);
  const qs = params.toString() ? `?${params}` : '';
  return request(`/api/companies/${encodeURIComponent(companyId)}/knowledge/documents${qs}`);
}

export async function createKnowledgeDocument(companyId, data) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/knowledge/documents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function uploadKnowledgeFile(companyId, { title, type, file, knowledgeBaseId }) {
  const form = new FormData();
  form.append('title', title);
  form.append('type', type || 'document');
  form.append('file', file);
  if (knowledgeBaseId) form.append('knowledgeBaseId', knowledgeBaseId);
  return request(`/api/companies/${encodeURIComponent(companyId)}/knowledge/upload`, {
    method: 'POST',
    body: form,
  });
}

export async function fetchAiEmployees(companyId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/ai-employees`);
}

export async function createAiEmployeeApi(companyId, data) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/ai-employees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateAiEmployeeApi(companyId, agentId, data) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/ai-employees/${encodeURIComponent(agentId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteAiEmployeeApi(companyId, agentId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/ai-employees/${encodeURIComponent(agentId)}`, {
    method: 'DELETE',
  });
}

export async function fetchConversations(companyId) {
  return fetchConversationsCached(companyId);
}

export async function fetchCustomers(companyId) {
  const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : '';
  return request(`/api/customers${qs}`);
}

export async function fetchCrmCustomers(companyId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/crm/customers`);
}

export async function fetchCrmLeads(companyId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/crm/leads`);
}

export async function fetchCrmPipeline(companyId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/crm/pipeline`);
}

export async function fetchTenantConversations(companyId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/conversations`);
}

export async function fetchConversationDetail(companyId, conversationId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}`);
}

export async function sendConversationReply(companyId, conversationId, payload) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}/reply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function setConversationTakeover(companyId, conversationId, { enabled = true, humanAgent = 'Staff' } = {}) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}/takeover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled, humanAgent }),
  });
}

export async function markConversationRead(companyId, conversationId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}/read`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
}

export async function assignConversation(companyId, conversationId, payload = {}) {
  return request(
    `/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}/assign`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export async function acceptConversation(companyId, conversationId, payload = {}) {
  return request(
    `/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}/accept`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export async function transferConversation(companyId, conversationId, payload = {}) {
  return request(
    `/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}/transfer`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export async function escalateConversation(companyId, conversationId, payload = {}) {
  return request(
    `/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}/escalate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export async function returnConversationToSarah(companyId, conversationId, payload = {}) {
  return request(
    `/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}/return-to-sarah`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export async function fetchHandoverSummary(companyId, conversationId) {
  return request(
    `/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}/handover-summary`
  );
}

export async function fetchAcceptQueue(companyId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/conversations/accept-queue`);
}

export async function saveInternalNote(companyId, conversationId, text, channel = 'sarah_app') {
  return request(
    `/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}/internal-note`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, channel }),
    }
  );
}

export async function fetchAppointments(companyId, { upcoming = true } = {}) {
  const qs = upcoming ? '?upcoming=true' : '';
  return request(`/api/companies/${encodeURIComponent(companyId)}/appointments${qs}`);
}

export async function createAppointmentApi(companyId, data) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/appointments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function cancelAppointmentApi(companyId, appointmentId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/appointments/${encodeURIComponent(appointmentId)}/cancel`, {
    method: 'POST',
  });
}

export async function fetchTenantNotifications(companyId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/notifications`);
}

export async function markAllNotificationsRead(companyId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/notifications/mark-all-read`, {
    method: 'POST',
  });
}

export async function downloadReport(companyId, reportType = 'weekly', format = 'html') {
  return request(`/api/companies/${encodeURIComponent(companyId)}/reports/${encodeURIComponent(reportType)}?format=${format}`);
}

export async function saveAutomation(companyId, workflow) {
  return request(`/api/automations/${encodeURIComponent(companyId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(workflow),
  });
}

export async function fetchWorkflows(companyId) {
  const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : '';
  return request(`/api/workflows${qs}`);
}

export async function patchPortalBranding(companyId, branding) {
  return request(`/api/portal/company/${encodeURIComponent(companyId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ branding }),
  });
}

export async function fetchWorkspaceSnapshot(companyId) {
  return request(`/api/portal/workspace/${encodeURIComponent(companyId)}`);
}

export async function inviteTeamMember(companyId, { email, role, departmentId } = {}) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/team/invite`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, role, departmentId }),
  });
}

/** Automotive Command Centre — Phase 1 read-only dashboard metrics. */
export async function fetchAutomotiveDashboard(companyId, { from, to, periodDays } = {}) {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  if (periodDays != null) params.set('periodDays', String(periodDays));
  const qs = params.toString() ? `?${params}` : '';
  return request(`/api/companies/${encodeURIComponent(companyId)}/automotive/dashboard${qs}`);
}

/* ── Sarah BOS commercial cycle (Central Motors pilot) ── */

export async function fetchBosCommercialCycles(companyId) {
  return request(`/api/portal/bos/cycles/${encodeURIComponent(companyId)}`, { silent: true });
}

export async function postBosCommercialCycleAction(companyId, cycleId, action, body = {}) {
  return request(
    `/api/portal/bos/cycles/${encodeURIComponent(companyId)}/${encodeURIComponent(cycleId)}/actions/${encodeURIComponent(action)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    }
  );
}

export async function fetchWorkforceInstructions(companyId, { module, status, limit } = {}) {
  const qs = new URLSearchParams();
  if (module) qs.set('module', module);
  if (status) qs.set('status', status);
  if (limit) qs.set('limit', String(limit));
  const q = qs.toString();
  return request(`/api/portal/bos/instructions/${encodeURIComponent(companyId)}${q ? `?${q}` : ''}`);
}

export async function createWorkforceInstruction(companyId, body = {}) {
  return request(`/api/portal/bos/instructions/${encodeURIComponent(companyId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
}

export async function completeWorkforceInstructionApi(companyId, instructionId, body = {}) {
  return request(
    `/api/portal/bos/instructions/${encodeURIComponent(companyId)}/${encodeURIComponent(instructionId)}/complete`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    }
  );
}

const portalTasksBase = (companyId) =>
  `/api/companies/${encodeURIComponent(companyId)}/crm/tasks`;

/** Operations Centre tasks — CRM paths (live on production API; portal alias when deployed). */
export async function fetchPortalTasks(companyId) {
  return request(portalTasksBase(companyId));
}

export async function createPortalTask(companyId, body) {
  return request(portalTasksBase(companyId), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
}

export async function updatePortalTask(companyId, taskId, patch) {
  return request(`${portalTasksBase(companyId)}/${encodeURIComponent(taskId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch || {}),
  });
}

/* ── Workspace Finance (not subscription billing) ── */

const financeBase = (companyId) => `/api/portal/finance/${encodeURIComponent(companyId)}`;

export async function fetchFinanceTransactions(companyId, { limit = 200 } = {}) {
  const qs = limit ? `?limit=${encodeURIComponent(limit)}` : '';
  return request(`${financeBase(companyId)}/transactions${qs}`);
}

export async function createFinanceTransaction(companyId, body) {
  return request(`${financeBase(companyId)}/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
}

export async function patchFinanceTransaction(companyId, transactionId, patch) {
  return request(`${financeBase(companyId)}/transactions/${encodeURIComponent(transactionId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch || {}),
  });
}

export async function voidFinanceTransaction(companyId, transactionId, voidReason) {
  return request(`${financeBase(companyId)}/transactions/${encodeURIComponent(transactionId)}/void`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voidReason }),
  });
}

export async function fetchFinanceInvoices(companyId, { limit = 200 } = {}) {
  const qs = limit ? `?limit=${encodeURIComponent(limit)}` : '';
  return request(`${financeBase(companyId)}/invoices${qs}`);
}

export async function fetchFinanceInvoice(companyId, invoiceId) {
  return request(`${financeBase(companyId)}/invoices/${encodeURIComponent(invoiceId)}`);
}

export async function createFinanceInvoice(companyId, body) {
  return request(`${financeBase(companyId)}/invoices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
}

export async function patchFinanceInvoice(companyId, invoiceId, patch) {
  return request(`${financeBase(companyId)}/invoices/${encodeURIComponent(invoiceId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch || {}),
  });
}

export async function voidFinanceInvoice(companyId, invoiceId, voidReason) {
  return request(`${financeBase(companyId)}/invoices/${encodeURIComponent(invoiceId)}/void`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voidReason }),
  });
}

export async function recordFinanceInvoicePayment(companyId, invoiceId, body) {
  return request(
    `${financeBase(companyId)}/invoices/${encodeURIComponent(invoiceId)}/payments`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    }
  );
}

export async function fetchFinanceCategories(companyId) {
  return request(`${financeBase(companyId)}/categories`);
}

export async function createFinanceCategory(companyId, body) {
  return request(`${financeBase(companyId)}/categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
}

export async function patchFinanceCategory(companyId, categoryId, patch) {
  return request(`${financeBase(companyId)}/categories/${encodeURIComponent(categoryId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch || {}),
  });
}

export async function updateTeamMemberRole(companyId, uid, role) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/team/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role }),
  });
}

export async function fetchDepartments(companyId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/departments`);
}

export async function fetchMarketplaceCatalog(queryString = '') {
  const params = new URLSearchParams(queryString);
  if (!params.has('audience')) params.set('audience', 'portal');
  const qs = params.toString();
  return request(`/api/marketplace/catalog?${qs}`);
}

export async function fetchPackDetail(packId) {
  return request(`/api/marketplace/pack/${encodeURIComponent(packId)}`);
}

/** Published customer reviews (public GET — 4C-4B-3). */
export async function fetchPackReviews(packId, { limit = 20, cursor = null } = {}) {
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', String(limit));
  if (cursor) params.set('cursor', cursor);
  const qs = params.toString();
  return request(
    `/api/marketplace/packs/${encodeURIComponent(packId)}/reviews${qs ? `?${qs}` : ''}`
  );
}

export async function fetchInstalledPacks(companyId) {
  return request(`/api/marketplace/installed/${encodeURIComponent(companyId)}`);
}

export async function fetchMarketplaceLifecycle(companyId) {
  return request(`/api/marketplace/lifecycle/${encodeURIComponent(companyId)}`);
}

export async function fetchPackUpdates(companyId) {
  return request(`/api/marketplace/installed/${encodeURIComponent(companyId)}/updates`);
}

/** Apply published pack version update (4C-5 — POST only; server merge-additive; canManageStaff). */
export async function applyPackUpdate(companyId, packId, targetVersion) {
  return request('/api/marketplace/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ companyId, packId, targetVersion }),
  });
}

export async function installMarketplacePack(companyId, packId, options = {}) {
  const result = await request('/api/marketplace/install', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ companyId, packId, ...options }),
  });

  if (result.data && !result.error && companyId) {
    invalidateHub();
    await prefetchHub(companyId, { force: true });
  }

  return result;
}

export async function submitPackReview(companyId, packId, review) {
  return request('/api/marketplace/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ companyId, packId, ...review }),
  });
}

export async function fetchIntegrationsHealth(companyId) {
  const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : '';
  return request(`/api/integrations/health${qs}`);
}

export async function fetchIntegrationChannels(companyId) {
  return request(`/api/integrations/channels/${encodeURIComponent(companyId)}`);
}

export async function fetchIntegrationLogs(companyId, { limit = 50, channel } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (channel) params.set('channel', channel);
  return request(`/api/integrations/logs/${encodeURIComponent(companyId)}?${params}`);
}

export async function fetchWhatsAppEmbeddedSignupConfig(companyId) {
  const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : '';
  return request(`/api/integrations/whatsapp/embedded-signup-config${qs}`);
}

export async function syncClientZeroWhatsApp(companyId, payload = {}) {
  return request(
    `/api/companies/${encodeURIComponent(companyId)}/integrations/whatsapp/sync-client-zero`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export async function completeWhatsAppEmbeddedSignup(companyId, payload) {
  return request(
    `/api/companies/${encodeURIComponent(companyId)}/integrations/whatsapp/embedded-signup`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export async function refreshWhatsAppMetaAuth(companyId, payload = {}) {
  return request(
    `/api/companies/${encodeURIComponent(companyId)}/integrations/whatsapp/refresh-meta-auth`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export async function sarahChat(payload) {
  const surface = payload?.surface || 'portal-admin';
  return request('/api/sarah/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      surface,
    }),
  });
}

export async function fetchSarahActiveSession(companyId, surface = 'portal-admin') {
  const qs = new URLSearchParams({ surface: surface || 'portal-admin' });
  if (companyId) qs.set('companyId', companyId);
  return request(`/api/sarah/sessions/active?${qs}`, { silent: true });
}

export async function fetchSarahSession(sessionId, companyId, surface = 'portal-admin') {
  const qs = new URLSearchParams({ surface: surface || 'portal-admin' });
  if (companyId) qs.set('companyId', companyId);
  return request(`/api/sarah/sessions/${encodeURIComponent(sessionId)}?${qs}`, { silent: true });
}

export async function createSarahSession(companyId, surface = 'portal-admin') {
  return request('/api/sarah/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ surface: surface || 'portal-admin', companyId }),
  });
}

export async function fetchSarahTools(companyId) {
  const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : '';
  return request(`/api/sarah/tools${qs}`);
}

/** MC-U-4C — tenant support cases */
export async function fetchSupportCases(companyId, { limit = 50, cursor, status } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set('cursor', cursor);
  if (status) params.set('status', status);
  return request(`/api/companies/${encodeURIComponent(companyId)}/support/cases?${params}`);
}

export async function createSupportCase(companyId, body) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/support/cases`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function patchSupportCase(companyId, caseId, body) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/support/cases/${encodeURIComponent(caseId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/* ---------- SNET-03 / SNET-04 — Sarah Network listing + verification (tenant) ---------- */

/** v1 envelope errors are `{ code, message, fields? }` — flatten to `{ error: string, code, fields }` for the portal. */
async function networkRequest(path, options = {}) {
  const res = await request(path, { silent: true, ...options });
  if (!res.error) return { data: res.data?.data ?? res.data };
  const e = res.error;
  const isObj = typeof e === 'object' && e !== null;
  return {
    error: isObj ? e.message || e.code || 'Request failed' : e,
    code: (isObj && e.code) || res.code,
    fields: isObj ? e.fields : undefined,
    missing: isObj ? e.missing : undefined,
    status: res.status,
  };
}

const jsonBody = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body || {}),
});

const networkOrg = (companyId) => `/api/network/v1/orgs/${encodeURIComponent(companyId)}`;

export async function fetchNetworkListing(companyId) {
  return networkRequest(`${networkOrg(companyId)}/listing`);
}

export async function saveNetworkListingDraft(companyId, patch) {
  return networkRequest(`${networkOrg(companyId)}/listing`, jsonBody('PUT', patch));
}

export async function publishNetworkListing(companyId) {
  return networkRequest(`${networkOrg(companyId)}/listing/publish`, jsonBody('POST'));
}

export async function unpublishNetworkListing(companyId) {
  return networkRequest(`${networkOrg(companyId)}/listing/unpublish`, jsonBody('POST'));
}

export async function fetchNetworkVerification(companyId) {
  return networkRequest(`${networkOrg(companyId)}/verification`);
}

/** body: { evidence?: [{ kind, label, url?|ref? }] } */
export async function submitNetworkVerification(companyId, body = {}) {
  return networkRequest(`${networkOrg(companyId)}/verification`, jsonBody('POST', body));
}

/** body: { items: [{ kind, label, url?|ref?|uploadId? }] } */
export async function addNetworkVerificationEvidence(companyId, items) {
  return networkRequest(`${networkOrg(companyId)}/verification/evidence`, jsonBody('POST', { items }));
}

/**
 * Upload an evidence file (Gate 6): request a tenant-scoped token, then PUT the bytes.
 * Resolves `{ data: { uploadId, file } }`; attach it with `{ kind, label, uploadId }` in the evidence call.
 * The server records size + sha256 only (the file bytes are not stored yet).
 */
export async function fetchPresenceMetrics(companyId) {
  return networkRequest(`${networkOrg(companyId)}/presence/metrics`);
}

export async function boostDiscoverProfile(companyId, body = {}) {
  return networkRequest(`${networkOrg(companyId)}/presence/boost`, jsonBody('POST', body));
}

export async function fetchStatusPosts(companyId) {
  return networkRequest(`${networkOrg(companyId)}/status-posts`);
}

export async function createStatusPost(companyId, body) {
  return networkRequest(`${networkOrg(companyId)}/status-posts`, jsonBody('POST', body));
}

/** SNA-01D — subscriber inbox + optional push fan-out */
export async function listSubscriberEvents(companyId, limit = 30) {
  const q = new URLSearchParams({ limit: String(limit) });
  return networkRequest(`${networkOrg(companyId)}/subscriber-events?${q}`);
}

/** @param {{ type: 'announcement'|'notification'|'reminder', title: string, body?: string }} body */
export async function postSubscriberEvent(companyId, body) {
  return networkRequest(`${networkOrg(companyId)}/subscriber-events`, jsonBody('POST', body));
}

export async function fetchSubscriberDeliverySummary(companyId) {
  return networkRequest(`${networkOrg(companyId)}/subscriber-events/delivery-summary`);
}

export async function scheduleStatusPosts(companyId, slots) {
  return networkRequest(`${networkOrg(companyId)}/status-posts/schedule`, jsonBody('POST', { slots }));
}

export async function updateStatusPost(companyId, postId, body) {
  return networkRequest(`${networkOrg(companyId)}/status-posts/${encodeURIComponent(postId)}`, jsonBody('PATCH', body));
}

export async function removeStatusPost(companyId, postId) {
  return networkRequest(`${networkOrg(companyId)}/status-posts/${encodeURIComponent(postId)}`, { method: 'DELETE' });
}

export async function boostStatusPost(companyId, postId, body = {}) {
  return networkRequest(
    `${networkOrg(companyId)}/status-posts/${encodeURIComponent(postId)}/boost`,
    jsonBody('POST', body)
  );
}

/** Upload logo/cover for Discover listing — returns `{ data: { publicUrl } }`. */
export async function uploadNetworkListingMediaFile(companyId, file, opts = {}) {
  const mimeType = file?.type || '';
  const kind = opts.kind === 'status' ? 'status' : 'listing';
  const issued = await networkRequest(
    `${networkOrg(companyId)}/listing/media-uploads`,
    jsonBody('POST', { mimeType, fileName: file?.name || null, byteLength: file?.size || 0, kind })
  );
  if (issued.error) return issued;
  const { uploadId, token } = issued.data;
  const done = await networkRequest(
    `${networkOrg(companyId)}/listing/media-uploads/${encodeURIComponent(uploadId)}?token=${encodeURIComponent(token)}`,
    { method: 'PUT', headers: { 'Content-Type': mimeType || 'application/octet-stream' }, body: await file.arrayBuffer() }
  );
  if (done.error) return done;
  return { data: { publicUrl: done.data.publicUrl, uploadId } };
}

const recBase = (companyId) => `/api/companies/${encodeURIComponent(companyId)}/recommendations`;

async function recRequest(path, options = {}) {
  const res = await request(path, { silent: true, ...options });
  if (!res.error) return { data: res.data?.data ?? res.data };
  const e = res.error;
  const isObj = typeof e === 'object' && e !== null;
  return {
    error: isObj ? e.message || e.code || 'Request failed' : e,
    code: (isObj && e.code) || res.code,
    status: res.status,
  };
}

export async function fetchRecOfferings(companyId) {
  return recRequest(`${recBase(companyId)}/offerings`);
}

export async function createRecOffering(companyId, body) {
  return recRequest(`${recBase(companyId)}/offerings`, jsonBody('POST', body));
}

export async function submitRecOfferingVerification(companyId, offeringId) {
  return recRequest(`${recBase(companyId)}/offerings/${encodeURIComponent(offeringId)}/submit-verification`, jsonBody('POST', {}));
}

export async function fetchRecPackages(companyId) {
  return recRequest(`${recBase(companyId)}/packages`);
}

export async function fetchRecCampaigns(companyId) {
  return recRequest(`${recBase(companyId)}/campaigns`);
}

export async function createRecCampaign(companyId, body) {
  return recRequest(`${recBase(companyId)}/campaigns`, jsonBody('POST', body));
}

export async function submitRecCampaign(companyId, campaignId) {
  return recRequest(`${recBase(companyId)}/campaigns/${encodeURIComponent(campaignId)}/submit`, jsonBody('POST', {}));
}

export async function activateRecCampaign(companyId, campaignId) {
  return recRequest(`${recBase(companyId)}/campaigns/${encodeURIComponent(campaignId)}/activate`, jsonBody('POST', {}));
}

export async function fetchRecCampaignUsage(companyId, campaignId) {
  return recRequest(`${recBase(companyId)}/campaigns/${encodeURIComponent(campaignId)}/usage`);
}

export async function startRecCampaignCheckout(companyId, campaignId) {
  return recRequest(`${recBase(companyId)}/campaigns/${encodeURIComponent(campaignId)}/checkout`, jsonBody('POST', {}));
}

export async function confirmRecCampaignCheckout(companyId, campaignId, body) {
  return recRequest(`${recBase(companyId)}/campaigns/${encodeURIComponent(campaignId)}/checkout/confirm`, jsonBody('POST', body));
}

export async function uploadNetworkEvidenceFile(companyId, file) {
  const mimeType = file?.type || '';
  const issued = await networkRequest(
    `${networkOrg(companyId)}/verification/evidence-uploads`,
    jsonBody('POST', { mimeType, fileName: file?.name || null, byteLength: file?.size || 0 })
  );
  if (issued.error) return issued;
  const { uploadId, token } = issued.data;
  const done = await networkRequest(
    `${networkOrg(companyId)}/verification/evidence-uploads/${encodeURIComponent(uploadId)}?token=${encodeURIComponent(token)}`,
    { method: 'PUT', headers: { 'Content-Type': mimeType || 'application/octet-stream' }, body: await file.arrayBuffer() }
  );
  if (done.error) return done;
  return { data: { uploadId, file: done.data.file } };
}
