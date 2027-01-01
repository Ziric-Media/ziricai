/** Backend API client — read-only admin + knowledge upload endpoints. */

import { apiRequest, getApiBase, withAuthHeaders } from '../shared/apiRequest.js';

async function request(path, options = {}) {
  return apiRequest(path, options);
}

export async function fetchHealth() {
  return request('/api/platform/health');
}

export async function fetchOperationsMetrics() {
  return request('/api/operations/metrics');
}

export async function fetchOperationsActivity() {
  return request('/api/operations/activity');
}

/** Read-only tenant CRM metrics — authoritative source for Analytics (B-MC-4a). */
export async function fetchTenantMissionMetrics(companyId) {
  if (!companyId) {
    return { error: 'companyId is required', status: 400, data: null };
  }
  return request(`/api/operations/tenant/${encodeURIComponent(companyId)}/metrics`, {
    silent: true,
  });
}

/** Read-only tenant analytics time-series — B-MC-4b (message documents, conversations, test drives). */
export async function fetchTenantAnalyticsTimeSeries(companyId, { startDate, endDate, series } = {}) {
  if (!companyId) {
    return { error: 'companyId is required', status: 400, data: null };
  }
  const params = new URLSearchParams();
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  if (series) params.set('series', series);
  const qs = params.toString();
  return request(
    `/api/operations/tenant/${encodeURIComponent(companyId)}/analytics/timeseries${qs ? `?${qs}` : ''}`,
    { silent: true }
  );
}

export async function fetchPlatformCompanies() {
  return request('/api/platform/companies');
}

export async function fetchPlatformCompany(companyId) {
  if (!companyId) {
    return { error: 'companyId is required', status: 400, data: null };
  }
  return request(`/api/platform/companies/${encodeURIComponent(companyId)}`);
}

export async function createPlatformCompany(body) {
  return request('/api/platform/companies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function updatePlatformCompany(companyId, body) {
  return request(`/api/platform/companies/${encodeURIComponent(companyId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function deletePlatformCompany(companyId) {
  return request(`/api/platform/companies/${encodeURIComponent(companyId)}`, {
    method: 'DELETE',
  });
}

/** Read-only tenant WhatsApp integration for Mission Control (B-MC-5c-2a). */
export async function fetchPlatformWhatsAppIntegration(companyId) {
  if (!companyId) {
    return { error: 'companyId is required', status: 400, data: null };
  }
  return request(
    `/api/platform/companies/${encodeURIComponent(companyId)}/integrations/whatsapp`,
    { silent: true }
  );
}

/** Register WhatsApp integration (B-MC-5c-2b — not wired to UI until 5c-2c). */
export async function registerPlatformWhatsAppIntegration(companyId, body = {}) {
  return request(
    `/api/platform/companies/${encodeURIComponent(companyId)}/integrations/whatsapp/register`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
}

/** Configure WhatsApp integration metadata (B-MC-5c-2b). */
export async function configurePlatformWhatsAppIntegration(companyId, body = {}) {
  return request(
    `/api/platform/companies/${encodeURIComponent(companyId)}/integrations/whatsapp`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
}

/** Client Zero — link WhatsApp from Railway/Meta env and activate. */
export async function syncPlatformClientZeroWhatsApp(companyId, body = {}) {
  return request(
    `/api/platform/companies/${encodeURIComponent(companyId)}/integrations/whatsapp/sync-client-zero`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
}

/** Activate WhatsApp integration (B-MC-5c-2b). */
export async function activatePlatformWhatsAppIntegration(companyId, body = {}) {
  return request(
    `/api/platform/companies/${encodeURIComponent(companyId)}/integrations/whatsapp/activate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
}

/** Deactivate WhatsApp integration (B-MC-5c-2b). */
export async function deactivatePlatformWhatsAppIntegration(companyId, body = {}) {
  return request(
    `/api/platform/companies/${encodeURIComponent(companyId)}/integrations/whatsapp/deactivate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
}

/** WhatsApp number pool inventory (AVAILABLE / IN USE). */
export async function fetchWhatsAppPoolNumbers(query = {}) {
  const params = new URLSearchParams();
  if (query.status) params.set('status', query.status);
  if (query.kind) params.set('kind', query.kind);
  const qs = params.toString();
  return request(`/api/platform/whatsapp-numbers${qs ? `?${qs}` : ''}`);
}

/** Add/update a Meta phone identity in the Ziric pool. */
export async function upsertWhatsAppPoolNumber(body = {}) {
  return request('/api/platform/whatsapp-numbers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Assign pool number to tenant WhatsApp (Meta identity link + optional activate). */
export async function assignWhatsAppPoolNumber(companyId, body = {}) {
  return request(
    `/api/platform/companies/${encodeURIComponent(companyId)}/integrations/whatsapp/assign-pool-number`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
}

/** Release pool number back to AVAILABLE. */
export async function releaseWhatsAppPoolNumber(numberId) {
  return request(`/api/platform/whatsapp-numbers/${encodeURIComponent(numberId)}/release`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
}

export async function fetchAdminConfig() {
  return request('/api/admin/config');
}

export async function uploadKnowledgeFile({ companyId, knowledgeBaseId, title, type, file }) {
  const form = new FormData();
  form.append('companyId', companyId);
  form.append('title', title);
  form.append('type', type);
  form.append('file', file);
  if (knowledgeBaseId) form.append('knowledgeBaseId', knowledgeBaseId);
  return request(`/api/companies/${encodeURIComponent(companyId)}/knowledge/upload`, {
    method: 'POST',
    body: form,
  });
}

export async function addKnowledgeEntry({ companyId, knowledgeBaseId, title, type, content, url }) {
  return createKnowledgeDocumentFromApi(companyId, {
    companyId,
    knowledgeBaseId,
    title,
    type,
    content,
    url,
  });
}

export async function createKnowledgeDocumentFromApi(companyId, data) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/knowledge/documents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateKnowledgeDocumentFromApi(companyId, docId, data) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/knowledge/documents/${encodeURIComponent(docId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteKnowledgeDocumentFromApi(companyId, docId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/knowledge/documents/${encodeURIComponent(docId)}`, {
    method: 'DELETE',
  });
}

export async function listKnowledgeFromApi(companyId) {
  const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : '';
  return request(`/api/knowledge${qs}`);
}

export async function listKnowledgeDocumentsFromApi(companyId, options = {}) {
  const params = new URLSearchParams();
  if (options.knowledgeBaseId) {
    params.set('knowledgeBaseId', options.knowledgeBaseId);
  }
  const qs = params.toString() ? `?${params.toString()}` : '';
  return request(`/api/companies/${encodeURIComponent(companyId)}/knowledge/documents${qs}`);
}

export async function fetchAiEmployeesFromApi(companyId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/ai-employees`);
}

export async function createAiEmployeeFromApi(companyId, data) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/ai-employees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateAiEmployeeFromApi(companyId, agentId, data) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/ai-employees/${encodeURIComponent(agentId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteAiEmployeeFromApi(companyId, agentId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/ai-employees/${encodeURIComponent(agentId)}`, {
    method: 'DELETE',
  });
}

export async function fetchConversationsFromApi(companyId) {
  if (!companyId) {
    return { error: 'companyId is required', status: 400 };
  }
  return request(`/api/companies/${encodeURIComponent(companyId)}/conversations`);
}

export async function fetchConversationMessagesFromApi(companyId, conversationId) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/conversations/${encodeURIComponent(conversationId)}`);
}

export async function fetchCustomersFromApi(companyId) {
  if (!companyId) {
    return { error: 'companyId is required', status: 400 };
  }
  return request(`/api/companies/${encodeURIComponent(companyId)}/crm/customers`);
}

export async function fetchCustomerFromApi(companyId, phone) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/crm/customers/${encodeURIComponent(phone)}`);
}

export async function patchCustomerFromApi(companyId, phone, body) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/crm/customers/${encodeURIComponent(phone)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function fetchCustomerTimelineFromApi(companyId, phone) {
  return request(`/api/companies/${encodeURIComponent(companyId)}/crm/customers/${encodeURIComponent(phone)}/timeline`);
}

export async function provisionCompanyWorkspace(companyId, companyData = {}) {
  return request('/api/platform/provision/company', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ companyId, ...companyData }),
  });
}

/**
 * Mission Control New Company — full operator tenant (Auth owner + Sarah + KB + CRM).
 */
export async function provisionOperatorTenant(companyData = {}) {
  return request('/api/platform/provision/operator-tenant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(companyData),
  });
}

export async function provisionAgentWorkspace(companyId, agentId, agentData = {}) {
  return request('/api/platform/provision/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ companyId, agentId, ...agentData }),
  });
}

export async function fetchCompanyLinks(companyId) {
  return request(`/api/platform/companies/${encodeURIComponent(companyId)}/links`);
}

export async function fetchMarketplaceCatalog(queryString = '') {
  const qs = queryString ? `?${queryString}` : '';
  return request(`/api/marketplace/catalog${qs}`);
}

export async function fetchPackDetail(packId) {
  return request(`/api/marketplace/pack/${encodeURIComponent(packId)}`);
}

export async function fetchInstalledPacks(companyId) {
  return request(`/api/marketplace/installed/${encodeURIComponent(companyId)}`);
}

export async function fetchPackUpdates(companyId) {
  return request(`/api/marketplace/installed/${encodeURIComponent(companyId)}/updates`);
}

export async function installMarketplacePack(companyId, packId, options = {}) {
  return request('/api/marketplace/install', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ companyId, packId, demoMode: true, ...options }),
  });
}

export async function fetchSupervisorReviews(companyId, limit = 10) {
  const qs = limit ? `?limit=${limit}` : '';
  return request(`/api/supervisor/reviews/${encodeURIComponent(companyId)}${qs}`);
}

/* ---------- Sarah Network (SNET-09) — platform APIs ---------- */
export async function fetchNetworkStats() {
  return request('/api/platform/network/v1/stats', { silent: true });
}

export async function fetchNetworkEntities({ q = '', status = '' } = {}) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (status) params.set('status', status);
  const qs = params.toString();
  return request(`/api/platform/network/v1/entities${qs ? `?${qs}` : ''}`, { silent: true });
}

export async function fetchNetworkEntity(snId) {
  return request(`/api/platform/network/v1/entities/${encodeURIComponent(snId)}`, { silent: true });
}

/** Open or return an officer verification case for Grant blue badge (platform). */
export async function openNetworkVerificationCase(snId) {
  return request(`/api/platform/network/v1/entities/${encodeURIComponent(snId)}/verification/open-case`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
    silent: true,
  });
}

/** Open officer case if needed, verify entity, persist blue badge (audited). */
export async function grantNetworkEntityVerification(snId, body) {
  return request(`/api/platform/network/v1/entities/${encodeURIComponent(snId)}/verification/grant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
    silent: true,
  });
}

/** body: { action: 'suspend' | 'reinstate', reason } */
export async function changeNetworkEntityStatus(snId, body) {
  return request(`/api/platform/network/v1/entities/${encodeURIComponent(snId)}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    silent: true,
  });
}

export async function fetchNetworkVerificationQueue(status = '') {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/api/platform/network/v1/verification${qs}`, { silent: true });
}

/** Case detail incl. attached evidence references (`evidenceRefs`). */
export async function fetchNetworkVerificationCase(caseId) {
  return request(`/api/platform/network/v1/verification/${encodeURIComponent(caseId)}`, { silent: true });
}

/** body: { action: 'start_review' | 'request_info' | 'verify' (alias approve) | 'reject' | 'restrict', note?, checks? } */
export async function decideNetworkVerification(caseId, body) {
  return request(`/api/platform/network/v1/verification/${encodeURIComponent(caseId)}/decision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    silent: true,
  });
}

export async function fetchNetworkModeration(status = '') {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/api/platform/network/v1/moderation${qs}`, { silent: true });
}

/** body: { action: 'start_review' | 'dismiss' | 'suspend_entity', note? } */
export async function decideNetworkModeration(caseId, body) {
  return request(`/api/platform/network/v1/moderation/${encodeURIComponent(caseId)}/decision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    silent: true,
  });
}

/* ---------- Sarah Network Phase 2.0 — evidence download, Search administration, platform roles ---------- */

/**
 * Download one stored verification evidence file (verification officer). Authenticated fetch -> blob -> save.
 * Resolves { ok: true, fileName } or { error }.
 */
export async function downloadNetworkEvidenceFile(caseId, evidenceId, fileName = 'evidence') {
  try {
    const path = `/api/platform/network/v1/verification/${encodeURIComponent(caseId)}/evidence/${encodeURIComponent(evidenceId)}/download`;
    const opts = await withAuthHeaders({ method: 'GET' });
    const res = await fetch(`${getApiBase()}${path}`, opts);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const e = data.error;
      return { error: (typeof e === 'object' && e ? e.message || e.code : e) || `Download failed (${res.status})`, status: res.status };
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const named = /filename="([^"]+)"/.exec(disposition)?.[1] || fileName;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = named;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return { ok: true, fileName: named };
  } catch (err) {
    return { error: err?.message || 'Download failed' };
  }
}

export async function fetchNetworkSearchConfig() {
  return request('/api/platform/network/v1/search-config', { silent: true });
}

/** body: { categories?: [{ id, label, keywords[] }], synonyms?: { term: [words] } } */
export async function saveNetworkSearchConfig(body) {
  return request('/api/platform/network/v1/search-config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    silent: true,
  });
}

export async function resetNetworkSearchConfig() {
  return request('/api/platform/network/v1/search-config/reset', { method: 'POST', silent: true });
}

/** Super admin only. */
export async function fetchNetworkRoles() {
  return request('/api/platform/network/v1/roles', { silent: true });
}

/** body: { roles: string[] } (empty list revokes). Super admin only. */
export async function setNetworkRoles(uid, body) {
  return request(`/api/platform/network/v1/roles/${encodeURIComponent(uid)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    silent: true,
  });
}

/* ---------- REC — Sarah Recommendations (MC queues) ---------- */

export async function fetchRecOfferingVerificationQueue(status = '') {
  const qs = new URLSearchParams();
  if (status) qs.set('status', status);
  const q = qs.toString();
  return request(`/api/operations/recommendations/verification-queue${q ? `?${q}` : ''}`, { silent: true });
}

export async function fetchRecOfferingVerificationCase(caseId) {
  return request(`/api/operations/recommendations/verification-queue/${encodeURIComponent(caseId)}`, { silent: true });
}

/** body: { action, note?, checks? } */
export async function decideRecOfferingVerification(caseId, body) {
  return request(`/api/operations/recommendations/verification-queue/${encodeURIComponent(caseId)}/decision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    silent: true,
  });
}

export async function fetchRecCampaignApprovalQueue(status = 'pending_approval') {
  const qs = new URLSearchParams();
  if (status) qs.set('status', status);
  return request(`/api/operations/recommendations/campaign-approval-queue?${qs}`, { silent: true });
}

export async function fetchRecCampaign(campaignId) {
  return request(`/api/operations/recommendations/campaigns/${encodeURIComponent(campaignId)}`, { silent: true });
}

/** body: { action: 'approve' | 'reject', note } */
export async function decideRecCampaign(campaignId, body) {
  return request(`/api/operations/recommendations/campaigns/${encodeURIComponent(campaignId)}/decision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    silent: true,
  });
}