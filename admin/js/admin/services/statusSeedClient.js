/**
 * Seeded Profiles — Mission Control governance client.
 */
import { apiRequest } from '../../shared/apiRequest.js';

const base = '/api/platform/governance/status-seeds';

async function get(path) {
  const result = await apiRequest(path, { silent: true });
  if (result.error) return { error: result.error, data: null };
  return { error: null, data: result.data };
}

async function send(method, path, body) {
  const result = await apiRequest(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    silent: true,
  });
  if (result.error) return { error: result.error, data: null };
  return { error: null, data: result.data };
}

async function uploadFile(path, file) {
  const form = new FormData();
  form.append('file', file, file.name);
  const result = await apiRequest(path, { method: 'POST', body: form, silent: true });
  if (result.error) return { error: result.error, data: null };
  return { error: null, data: result.data };
}

export function fetchStatusSeedAccounts(query = {}) {
  const q = new URLSearchParams();
  if (query.programmeId) q.set('programmeId', query.programmeId);
  if (query.state) q.set('state', query.state);
  const qs = q.toString();
  return get(`${base}${qs ? `?${qs}` : ''}`);
}

export function fetchStatusSeedProgrammeOverview(programmeId = 'status_starter_v1') {
  return get(`${base}/programmes/${encodeURIComponent(programmeId)}/overview`);
}

export function fetchStatusSeedStudio(uid) {
  return get(`${base}/${encodeURIComponent(uid)}/studio`);
}

export function fetchStatusSeedPosts(uid) {
  return get(`${base}/${encodeURIComponent(uid)}/posts`);
}

export function publishStatusSeedPost(uid, body) {
  return send('POST', `${base}/${encodeURIComponent(uid)}/posts`, body);
}

export function pauseStatusSeedAccount(uid) {
  return send('POST', `${base}/${encodeURIComponent(uid)}/pause`, {});
}

export function activateStatusSeedAccount(uid) {
  return send('POST', `${base}/${encodeURIComponent(uid)}/activate`, {});
}

export function uploadSeedAvatar(uid, file) {
  return uploadFile(`${base}/${encodeURIComponent(uid)}/avatar`, file);
}

export function uploadSeedCover(uid, file) {
  return uploadFile(`${base}/${encodeURIComponent(uid)}/cover`, file);
}

export function uploadSeedPostMedia(uid, file) {
  return uploadFile(`${base}/${encodeURIComponent(uid)}/post-media`, file);
}