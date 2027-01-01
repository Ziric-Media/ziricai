/**
 * Connects UX prototype My Sarah to U1/U2 consumer APIs (Firebase auth + Personal Sarah chat).
 */
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  setPersistence,
  browserLocalPersistence,
} from 'firebase/auth';
import {
  runSingleflightForcedRefresh,
  isAuthRefreshBackoffActive,
  isQuotaExceededError,
} from './sarah-auth-refresh-coordinator.mjs';

const POPIA_CONSENT_VERSION = 'sarah-u1-2026-11-04';
const SESSION_STORAGE_KEY = 'sarah.app.personalSarah.sessionId';
const LEGACY_SESSION_STORAGE_KEY = 'sarah.prototype.personalSarah.sessionId';

/** @typedef {'connecting'|'connected'|'offline'|'auth_required'|'error'} SarahConnectionState */

function cfg() {
  return window.__ZIRICAI_CONFIG__ || {};
}

function firebaseConfig() {
  const fb = cfg().firebase;
  if (!fb || !fb.apiKey || String(fb.apiKey).includes('your_firebase')) return null;
  return fb;
}

export function isLiveEnabled() {
  if (cfg().prototypeLive === false) return false;
  if (typeof location !== 'undefined' && location.protocol === 'file:') return false;
  return Boolean(firebaseConfig());
}

function isLongRunningApiPath(path) {
  const p = String(path || '').split('?')[0];
  if (p === '/api/personal-sarah/chat') return true;
  if (/^\/api\/user-conversations\/[^/]+\/messages$/.test(p)) return true;
  if (/^\/api\/personal-sarah\/sessions\/[^/]+\/work\/submit$/.test(p)) return true;
  return false;
}

/** PSI-07 Listen + voice note — always hit Railway API (not only Netlify proxy). */
function isPersonalSarahVoiceApiPath(path) {
  const p = String(path || '').split('?')[0];
  return p === '/api/personal-sarah/voice/config'
    || p === '/api/personal-sarah/voice/speak'
    || p === '/api/personal-sarah/voice/transcribe'
    || p.startsWith('/api/personal-sarah/voice/pronunciation/');
}

/** SC-03 Sarah Call / OpenAI Realtime negotiate — use Railway directly (avoid Netlify proxy timeouts). */
function isSarahCallApiPath(path) {
  const p = String(path || '').split('?')[0];
  return p === '/api/sarah-call/config'
    || p === '/api/sarah-call/history'
    || p === '/api/sarah-call/sessions'
    || /^\/api\/sarah-call\/sessions\/[^/]+(\/heartbeat|\/end|\/tools\/invoke)?$/.test(p);
}

/** Status / chat attachments — bypass Netlify proxy (~26s cap) for faster parallel image loads. */
function isPublicMediaContentPath(path) {
  const p = String(path || '').split('?')[0];
  return /^\/api\/chat\/media\/[^/]+\/content$/.test(p)
    || /^\/api\/network\/v1\/listing-media\/[^/]+\/content$/.test(p);
}

function isLocalDevOrigin() {
  if (typeof location === 'undefined' || !location.hostname) return false;
  const h = location.hostname;
  if (h === 'localhost' || h === '127.0.0.1') return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  return /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(h);
}

function resolveApiBase(path = '') {
  if (isLocalDevOrigin() && location.origin && location.protocol !== 'file:') {
    return String(location.origin).replace(/\/$/, '');
  }
  const c = cfg();
  const explicit = c.apiBase;
  if (explicit !== undefined && explicit !== null && String(explicit).trim() !== '') {
    return String(explicit).replace(/\/$/, '');
  }
  // Short calls (health, profile, lists) stay on sarah.ziricai.com/api — reliable on mobile networks.
  // Long Sarah turns bypass the Netlify proxy (~26s cap) and call Railway directly (CORS allowed).
  if (
    isLongRunningApiPath(path)
    || isPersonalSarahVoiceApiPath(path)
    || isSarahCallApiPath(path)
    || isPublicMediaContentPath(path)
  ) {
    const direct = c.sites?.api || 'https://ziricai-production.up.railway.app';
    return String(direct).replace(/\/$/, '');
  }
  if (typeof location !== 'undefined' && location.origin && location.protocol !== 'file:') {
    return String(location.origin).replace(/\/$/, '');
  }
  return 'https://ziricai-production.up.railway.app';
}

function buildApiUrl(path) {
  const p = path.startsWith('/') ? path : `/${path}`;
  const base = resolveApiBase(path);
  return base ? `${String(base).replace(/\/$/, '')}${p}` : p;
}

/** Keep browser uploads on sarah.ziricai.com /api proxy (avoids cross-origin PUT failures in TWA). */
function sameOriginApiUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return raw;
  try {
    const u = new URL(raw, typeof location !== 'undefined' ? location.origin : undefined);
    if (u.pathname.startsWith('/api/')) {
      const origin = typeof location !== 'undefined' ? location.origin : '';
      return origin ? `${origin}${u.pathname}${u.search}` : `${u.pathname}${u.search}`;
    }
  } catch {
    /* ignore */
  }
  if (raw.startsWith('/api/') && typeof location !== 'undefined') {
    return `${location.origin}${raw}`;
  }
  return raw;
}

let auth = null;
let signedInUser = null;
let consumerProfile = null;
let authReady = false;
/** @type {SarahConnectionState} */
let connectionState = 'connecting';
let lastHealthError = '';

async function withAuthHeaders(options = {}) {
  const headers = { ...(options.headers || {}) };
  if (auth) {
    await Promise.race([
      auth.authStateReady(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('AUTH_READY_TIMEOUT')), 8000)),
    ]).catch(() => null);
    const user = auth.currentUser || signedInUser;
    if (user) {
      const token = await Promise.race([
        user.getIdToken(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('AUTH_TOKEN_TIMEOUT')), 8000)),
      ]).catch(() => null);
      if (token) headers.Authorization = `Bearer ${token}`;
    }
  }
  return { ...options, headers };
}

function normalizeApiErrorBody(data, status) {
  const errBody = data?.error;
  const message =
    typeof errBody === 'string'
      ? errBody
      : errBody?.message || data?.message || `Request failed (${status})`;
  const code =
    (typeof errBody === 'object' && errBody?.code) || data?.code || (status === 401 ? 'UNAUTHORIZED' : undefined);
  return { message, code };
}

export function formatSarahApiError(error) {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (error?.message) return String(error.message);
  return 'Request failed';
}

function sarahCallRequestTimeoutMs() {
  const mobile = /iPhone|iPad|iPod|Android|Mobile/i.test(
    typeof navigator !== 'undefined' ? navigator.userAgent || '' : ''
  );
  return mobile ? 120_000 : 90_000;
}

function isMobileClient() {
  return /iPhone|iPad|iPod|Android|Mobile/i.test(
    typeof navigator !== 'undefined' ? navigator.userAgent || '' : ''
  );
}

export function isSarahVoiceNetworkPaused() {
  if (typeof window === 'undefined') return false;
  if (window.__SC_CALL_BUSY) return true;
  const until = Number(window.__SC_CALL_NETWORK_COOLDOWN_UNTIL) || 0;
  return Date.now() < until;
}

function isDeferrableBackgroundGet(path, method = 'GET') {
  if (String(method || 'GET').toUpperCase() !== 'GET') return false;
  if (!isSarahVoiceNetworkPaused()) return false;
  const p = String(path || '').split('?')[0];
  if (p === '/api/health') return false;
  if (isSarahCallApiPath(p)) return false;
  return true;
}

async function waitForVoiceNetworkUnpaused(path, method) {
  if (!isDeferrableBackgroundGet(path, method)) return;
  let spins = 0;
  while (isSarahVoiceNetworkPaused() && spins < 90) {
    await new Promise((resolve) => {
      window.setTimeout(resolve, 100);
    });
    spins += 1;
  }
}

const apiGetInflight = new Map();
let apiActiveRequests = 0;
const apiRequestWaiters = [];

function apiMaxConcurrent() {
  return isMobileClient() ? 4 : 12;
}

async function withApiSlot(fn) {
  while (apiActiveRequests >= apiMaxConcurrent()) {
    await new Promise((resolve) => {
      apiRequestWaiters.push(resolve);
    });
  }
  apiActiveRequests += 1;
  try {
    return await fn();
  } finally {
    apiActiveRequests = Math.max(0, apiActiveRequests - 1);
    const next = apiRequestWaiters.shift();
    if (next) next();
  }
}

function apiGetDedupeKey(path, method) {
  const m = String(method || 'GET').toUpperCase();
  if (m !== 'GET') return '';
  return `${m}:${String(path || '').split('?')[0]}`;
}

async function apiRequestCore(path, options = {}) {
  const { silent = false, timeoutMs = 28000, __authRetry = false, feedRequest = false, ...fetchOptions } = options;
  if (
    isAuthRefreshBackoffActive() &&
    auth?.currentUser &&
    path !== '/api/health'
  ) {
    return {
      error: 'Authentication temporarily unavailable. Try again in a moment.',
      code: 'AUTH_QUOTA_BACKOFF',
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const finalOptions = await withAuthHeaders({ ...fetchOptions, signal: controller.signal });
    const res = await fetch(buildApiUrl(path), finalOptions);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const { message, code } = normalizeApiErrorBody(data, res.status);
      const out = {
        error: message,
        code,
        status: res.status,
        data,
      };
      if (res.status === 401 && !__authRetry && (code === 'UNAUTHORIZED' || /authentication required/i.test(message))) {
        const refreshed = await ensureFreshAuthToken();
        if (!refreshed.error) {
          return apiRequest(path, { ...options, __authRetry: true, skipDedupe: true });
        }
      }
      return out;
    }
    return { data, status: res.status };
  } catch (err) {
    const raw = String(err?.message || '');
    const failedToFetch = /failed to fetch|networkerror|load failed|insufficient_resources/i.test(raw);
    const message =
      err?.name === 'AbortError'
        ? 'Request timed out. Check your connection and try again.'
        : failedToFetch
          ? options.feedRequest
            ? 'Status is taking longer than usual. Pull to refresh in a moment.'
            : 'Connection lost or the server is slow. Your post may still go through — wait a moment and refresh.'
          : raw || 'Network error';
    if (!silent) console.warn('[SarahLive]', message);
    return {
      error: message,
      code: err?.name === 'AbortError' ? 'TIMEOUT' : /insufficient_resources/i.test(raw) ? 'ERR_INSUFFICIENT_RESOURCES' : undefined,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function apiRequest(path, options = {}) {
  const { skipDedupe = false, __authRetry = false, ...rest } = options;
  const method = rest.method || 'GET';
  await waitForVoiceNetworkUnpaused(path, method);

  const dedupeKey = !skipDedupe && !__authRetry ? apiGetDedupeKey(path, method) : '';
  if (dedupeKey && apiGetInflight.has(dedupeKey)) {
    return apiGetInflight.get(dedupeKey);
  }

  const task = withApiSlot(() => apiRequestCore(path, { __authRetry, ...rest }));

  if (dedupeKey) {
    apiGetInflight.set(dedupeKey, task);
    task.finally(() => {
      if (apiGetInflight.get(dedupeKey) === task) apiGetInflight.delete(dedupeKey);
    });
  }
  return task;
}

function readSessionId() {
  try {
    let id = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!id) {
      id = localStorage.getItem(LEGACY_SESSION_STORAGE_KEY);
      if (id) {
        localStorage.setItem(SESSION_STORAGE_KEY, id);
        localStorage.removeItem(LEGACY_SESSION_STORAGE_KEY);
      }
    }
    return id;
  } catch {
    return null;
  }
}

function persistSessionId(id) {
  try {
    if (id) localStorage.setItem(SESSION_STORAGE_KEY, id);
    else localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

const connectionListeners = new Set();

function setConnectionState(next, detail = '') {
  const nextDetail = detail || '';
  if (connectionState === next && (lastHealthError || '') === nextDetail) return;
  connectionState = next;
  lastHealthError = nextDetail;
  connectionListeners.forEach((fn) => {
    try {
      fn(connectionState, detail);
    } catch (e) {
      console.warn('[SarahLive] connection listener', e);
    }
  });
}

export function getConnectionState() {
  return connectionState;
}

export function onConnectionChange(fn) {
  connectionListeners.add(fn);
  fn(connectionState, lastHealthError);
  return () => connectionListeners.delete(fn);
}

export async function checkApiHealth() {
  if (!isLiveEnabled()) {
    setConnectionState('offline', 'Live mode unavailable');
    return { ok: false, state: connectionState };
  }
  const wasConnected = connectionState === 'connected';
  if (!wasConnected) setConnectionState('connecting');
  const res = await apiRequest('/api/health', { silent: true });
  if (res.error) {
    setConnectionState('offline', res.error);
    return { ok: false, state: connectionState, error: res.error };
  }
  const status = res.data?.status;
  if (status && status !== 'ok' && status !== 'starting') {
    setConnectionState('error', `API status: ${status}`);
    return { ok: false, state: connectionState, error: lastHealthError };
  }
  if (auth) {
    try {
      await auth.authStateReady();
      if (auth.currentUser) signedInUser = auth.currentUser;
    } catch {
      /* ignore */
    }
  }
  if (!signedInUser) {
    if (connectionState !== 'auth_required') setConnectionState('auth_required');
    return { ok: true, state: connectionState, authenticated: false };
  }
  if (!wasConnected || connectionState !== 'connected') setConnectionState('connected');
  return { ok: true, state: connectionState, authenticated: true };
}

async function bootstrapConsumerProfile(extra = {}) {
  return apiRequest('/api/users/bootstrap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: signedInUser?.email,
      popiaConsentVersion: POPIA_CONSENT_VERSION,
      ...extra,
    }),
  });
}

const CONSUMER_PROFILE_FRESH_MS = 90_000;
let consumerProfileFetchedAt = 0;

async function fetchConsumerProfile({ force = false } = {}) {
  if (
    !force &&
    consumerProfile?.uid &&
    Date.now() - consumerProfileFetchedAt < CONSUMER_PROFILE_FRESH_MS
  ) {
    return { data: { profile: consumerProfile }, status: 200 };
  }
  const res = await apiRequest('/api/users/profile', { silent: true, timeoutMs: 28_000 });
  if (!res.error) consumerProfileFetchedAt = Date.now();
  return res;
}

export async function uploadProfilePhoto(file) {
  if (!file) return { error: 'Choose an image file.' };
  const form = new FormData();
  form.append('file', file);
  const headers = {};
  await auth.authStateReady();
  const user = auth?.currentUser;
  if (user) {
    const token = await user.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  try {
    const res = await fetch(buildApiUrl('/api/auth/profile-photo'), {
      method: 'POST',
      headers,
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const { message, code } = normalizeApiErrorBody(data, res.status);
      return { error: message, code, status: res.status };
    }
    const photoURL = data?.profile?.photoURL || data?.profile?.photoUrl;
    if (photoURL) {
      consumerProfile = { ...(consumerProfile || {}), photoURL: String(photoURL) };
    }
    await refreshConsumerProfile();
    notifyAuth();
    return { data };
  } catch (err) {
    return { error: err.message || 'Upload failed' };
  }
}

export async function patchConsumerProfile(patch = {}) {
  let res = await apiRequest('/api/users/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (
    res.error &&
    (res.code === 'CONSUMER_PROFILE_REQUIRED' || res.status === 403) &&
    signedInUser
  ) {
    try {
      await ensureConsumerProfile({
        email: signedInUser.email || undefined,
        popiaConsentVersion: POPIA_CONSENT_VERSION,
      });
    } catch {
      /* retry patch below if bootstrap succeeded */
    }
    res = await apiRequest('/api/users/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  }
  if (!res.error) {
    consumerProfile = res.data?.profile || consumerProfile;
    notifyAuth();
  }
  return res;
}

export async function refreshConsumerProfile() {
  const prof = await fetchConsumerProfile();
  if (!prof.error) {
    const prev = consumerProfile;
    const next = prof.data?.profile || prof.profile || consumerProfile;
    const prevId = String(prev?.uid || prev?.id || '');
    const nextId = String(next?.uid || next?.id || '');
    consumerProfile = next;
    if (prevId !== nextId || JSON.stringify(prev) !== JSON.stringify(next)) {
      notifyAuth();
    }
  }
  return consumerProfile;
}

let ensureConsumerProfileInflight = null;

async function ensureConsumerProfileInner(extra = {}) {
  let prof = await fetchConsumerProfile();
  if (prof.error) {
    const missingProfile =
      prof.code === 'CONSUMER_PROFILE_REQUIRED' ||
      prof.data?.error?.code === 'CONSUMER_PROFILE_REQUIRED' ||
      (prof.status === 403 && /profile required|bootstrap/i.test(String(prof.error || '')));
    if (prof.status === 401 || prof.code === 'UNAUTHORIZED') {
      setConnectionState('auth_required', prof.error);
      throw new Error(prof.error);
    }
    if (missingProfile || prof.status === 404) {
      const boot = await bootstrapConsumerProfile(extra);
      if (boot.error) throw new Error(boot.error);
      const bootProfile = boot.data?.profile || boot.data?.data?.profile;
      if (bootProfile) consumerProfile = bootProfile;
      prof = await fetchConsumerProfile();
    } else if (prof.error) {
      throw new Error(prof.error);
    }
  }
  if (prof.error) throw new Error(prof.error);
  consumerProfile = prof.data?.profile || prof.profile || consumerProfile;
  void detectConsumerCountry();
  return consumerProfile;
}

async function ensureConsumerProfile(extra = {}) {
  if (ensureConsumerProfileInflight) return ensureConsumerProfileInflight;
  ensureConsumerProfileInflight = ensureConsumerProfileInner(extra).finally(() => {
    ensureConsumerProfileInflight = null;
  });
  return ensureConsumerProfileInflight;
}

function readClientGeoHints() {
  let timezone = '';
  let locale = '';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    /* ignore */
  }
  try {
    locale = navigator.language || '';
  } catch {
    /* ignore */
  }
  return { timezone, locale };
}

/** ISO country code for Sarah market (profile or last detect-country). */
export function getConsumerMarketCountryCode() {
  const p = consumerProfile || {};
  const code = String(p.countryCode || '').trim();
  if (/^[A-Za-z]{2}$/.test(code)) return code.toUpperCase();
  const country = String(p.country || '').trim().toLowerCase();
  if (/india/.test(country)) return 'IN';
  if (/china/.test(country)) return 'CN';
  if (/zimbabwe/.test(country)) return 'ZW';
  if (/south africa/.test(country)) return 'ZA';
  if (/nigeria/.test(country)) return 'NG';
  if (/pakistan/.test(country)) return 'PK';
  if (/bangladesh/.test(country)) return 'BD';
  if (/united states|usa|u\.s\./.test(country)) return 'US';
  if (/united kingdom|britain|england/.test(country)) return 'GB';
  if (/united arab emirates|uae|emirates/.test(country)) return 'AE';
  if (/kenya/.test(country)) return 'KE';
  if (/singapore/.test(country)) return 'SG';
  if (/malaysia/.test(country)) return 'MY';
  if (/australia/.test(country)) return 'AU';
  if (/canada/.test(country)) return 'CA';
  if (/saudi/.test(country)) return 'SA';
  if (/philippines/.test(country)) return 'PH';
  if (/indonesia/.test(country)) return 'ID';
  return '';
}

export async function detectConsumerCountry() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const hints = readClientGeoHints();
  const res = await apiRequest('/api/users/detect-country', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(hints),
    silent: true,
  });
  if (!res.error) {
    const profile = res.data?.profile;
    if (profile) {
      consumerProfile = profile;
      notifyAuth();
    }
  }
  return res;
}

export function isSignedIn() {
  return Boolean(signedInUser);
}

export function isAuthReady() {
  return authReady;
}

/** True when Firebase session exists (includes brief boot window before profile load). */
export function hasLiveSession() {
  return Boolean(signedInUser || auth?.currentUser);
}

export async function ensureFreshAuthToken() {
  if (!auth) return { error: 'Sign-in is not ready yet', code: 'AUTH_UNAVAILABLE' };
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return { error: 'Sign in to continue', code: 'AUTH_REQUIRED' };

  return runSingleflightForcedRefresh(async () => {
    try {
      await user.getIdToken(true);
      signedInUser = user;
      return { ok: true };
    } catch (err) {
      const message = err?.message || 'Could not refresh sign-in';
      return {
        error: message,
        code: isQuotaExceededError(err) ? 'AUTH_QUOTA_BACKOFF' : 'AUTH_TOKEN_FAILED',
      };
    }
  });
}

/** Mobile TWA often needs a moment after paint before Firebase user is attachable. */
export async function waitForLiveSession(maxMs = 12000) {
  if (!auth) {
    return { error: 'App is still starting. Wait a few seconds and try again.', code: 'AUTH_UNAVAILABLE' };
  }
  const end = Date.now() + maxMs;
  while (Date.now() < end) {
    if (auth) {
      await Promise.race([
        auth.authStateReady(),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    }
    const user = signedInUser || auth?.currentUser;
    if (user) {
      signedInUser = user;
      try {
        await Promise.race([
          user.getIdToken(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('token')), 3000)),
        ]);
        return { ok: true, user };
      } catch {
        /* retry */
      }
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return {
    error: 'Sign-in is still loading. Wait a moment or open Status again.',
    code: 'AUTH_PENDING',
  };
}

export function getConsumerProfile() {
  return consumerProfile;
}

export function getSignedInEmail() {
  return (
    String(signedInUser?.email || auth?.currentUser?.email || consumerProfile?.email || '').trim() || ''
  );
}

export function getSessionId() {
  return readSessionId();
}

export async function fetchActiveSession() {
  const res = await apiRequest('/api/personal-sarah/sessions/active', { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  const session = res.data?.session;
  if (!session) return { session: null };
  if (session.id) persistSessionId(session.id);
  return {
    sessionId: session.id,
    title: session.title,
    messages: (session.messages || []).map((m) => ({
      role: m.role,
      content: m.content,
    })),
  };
}

let personalSessionsInflight = null;
let personalSessionsCache = null;
let personalSessionsCacheAt = 0;
const PERSONAL_SESSIONS_CACHE_MS = 20_000;

export async function fetchPersonalSessions({ force = false } = {}) {
  const now = Date.now();
  if (!force && personalSessionsCache && now - personalSessionsCacheAt < PERSONAL_SESSIONS_CACHE_MS) {
    return personalSessionsCache;
  }
  if (!force && personalSessionsInflight) return personalSessionsInflight;

  personalSessionsInflight = (async () => {
    const res = await apiRequest('/api/personal-sarah/sessions', { silent: true });
    const out = res.error
      ? { error: res.error, code: res.code, status: res.status }
      : { sessions: res.data?.sessions || [] };
    if (!res.error) {
      personalSessionsCache = out;
      personalSessionsCacheAt = Date.now();
    } else if (personalSessionsCache) {
      return personalSessionsCache;
    }
    return out;
  })().finally(() => {
    personalSessionsInflight = null;
  });

  return personalSessionsInflight;
}

export async function archivePersonalSarahSession(sessionId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(sessionId || '').trim();
  if (!id) return { error: 'Session id required', code: 'SESSION_ID_REQUIRED' };
  const res = await apiRequest(`/api/personal-sarah/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { session: res.data?.session };
}

export async function patchChatConversationPreferences(conversationId, patch = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(conversationId || '').trim();
  if (!id) return { error: 'Conversation id required', code: 'CONVERSATION_ID_REQUIRED' };
  const res = await apiRequest(`/api/chat/conversations/${encodeURIComponent(id)}/preferences`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch || {}),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { preferences: res.data?.preferences };
}

export async function createPersonalSession(options = {}) {
  const body = { title: options.title || undefined };
  if (options.mode) body.mode = options.mode;
  const res = await apiRequest('/api/personal-sarah/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  const session = res.data?.session;
  if (session?.id) persistSessionId(session.id);
  return { session };
}

export async function fetchSarahCallConfig() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/sarah-call/config', { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { config: res.data?.config || res.data };
}

export async function startSarahCall(body) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/sarah-call/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
    timeoutMs: sarahCallRequestTimeoutMs(),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return res.data;
}

export async function heartbeatSarahCall(callId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const path = `/api/sarah-call/sessions/${encodeURIComponent(callId)}/heartbeat`;
  const res = await apiRequest(path, { method: 'POST', timeoutMs: 15_000 });
  if (res.error) return { error: res.error, code: res.code };
  return res.data;
}

export async function endSarahCallSession(callId, body) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const path = `/api/sarah-call/sessions/${encodeURIComponent(callId)}/end`;
  const res = await apiRequest(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  if (res.error) return { error: res.error, code: res.code };
  return res.data;
}

export async function fetchSarahCallHistory() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/sarah-call/history', { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return { calls: res.data?.calls || [] };
}

export async function fetchSarahCallDetail(callId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const path = `/api/sarah-call/sessions/${encodeURIComponent(callId)}`;
  const res = await apiRequest(path, { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return { call: res.data?.call };
}

export async function invokeSarahCallTool(callId, body) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const path = `/api/sarah-call/sessions/${encodeURIComponent(callId)}/tools/invoke`;
  const res = await apiRequest(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
    timeoutMs: 45_000,
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return res.data || { result: res.result };
}

let personalVoiceConfigInflight = null;
let personalVoiceConfigCache = null;
let personalVoiceConfigCacheAt = 0;
const PERSONAL_VOICE_CONFIG_CACHE_MS = 120_000;

export async function fetchPersonalVoiceConfig({ force = false } = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const now = Date.now();
  if (!force && personalVoiceConfigCache && now - personalVoiceConfigCacheAt < PERSONAL_VOICE_CONFIG_CACHE_MS) {
    return personalVoiceConfigCache;
  }
  if (!force && personalVoiceConfigInflight) return personalVoiceConfigInflight;

  personalVoiceConfigInflight = (async () => {
    const res = await apiRequest('/api/personal-sarah/voice/config', { silent: true });
    const out = res.error ? { error: res.error, code: res.code } : { voice: res.data?.voice || res.data };
    if (!res.error) {
      personalVoiceConfigCache = out;
      personalVoiceConfigCacheAt = Date.now();
    } else if (personalVoiceConfigCache) return personalVoiceConfigCache;
    return out;
  })().finally(() => {
    personalVoiceConfigInflight = null;
  });

  return personalVoiceConfigInflight;
}

export async function speakPersonalSarahText(text, opts = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const clean = String(text || '').trim();
  if (!clean) return { error: 'text required', code: 'TEXT_REQUIRED' };
  const res = await apiRequest('/api/personal-sarah/voice/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: clean.slice(0, 4096), voice: opts.voice }),
    timeoutMs: opts.timeoutMs ?? 45_000,
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { audioBase64: res.data?.audioBase64, mimeType: res.data?.mimeType || 'audio/mpeg' };
}

export async function fetchVoxLexicon() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/voice/pronunciation/lexicon', { silent: true });
  if (res.error) return res;
  return { lexicon: res.data?.lexicon || res.data };
}

export async function fetchVoxPronunciationPrefs() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/voice/pronunciation/preferences', { silent: true });
  if (res.error) return res;
  return { vox: res.data?.vox || res.data };
}

export async function saveVoxPronunciationOverride({ word, speakForm }) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/voice/pronunciation/override', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ word, speakForm }),
  });
  if (res.error) return res;
  return { vox: res.data?.vox || res.data };
}

export async function previewVoxSpeechText(text) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/voice/pronunciation/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: String(text || '').slice(0, 2000) }),
    silent: true,
  });
  if (res.error) return res;
  return { prepared: res.data?.prepared || res.data };
}

export async function transcribePersonalSarahAudioFile(file) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  if (!file) return { error: 'No file', code: 'AUDIO_REQUIRED' };
  const session = await waitForLiveSession(8000);
  if (!session.ok) return session;
  const fd = new FormData();
  fd.append('audio', file, file.name || 'voice.webm');
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 18_000) : null;
  try {
    const path = '/api/personal-sarah/voice/transcribe';
    const fetchOpts = await withAuthHeaders({
      method: 'POST',
      body: fd,
      signal: controller?.signal,
    });
    const res = await fetch(buildApiUrl(path), fetchOpts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const { message, code } = normalizeApiErrorBody(data, res.status);
      return { error: message, code, status: res.status };
    }
    return { text: data.text || data.data?.text || '' };
  } catch (err) {
    const message =
      err?.name === 'AbortError' ? 'Transcription timed out. Try again.' : err.message || 'Transcription failed';
    return { error: message, code: err?.name === 'AbortError' ? 'TIMEOUT' : undefined };
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

let personalQuotaInflight = null;
let personalQuotaCache = null;
let personalQuotaCacheAt = 0;
const PERSONAL_QUOTA_CACHE_MS = 12_000;

export function invalidatePersonalQuotaCache() {
  personalQuotaCache = null;
  personalQuotaCacheAt = 0;
}

export async function fetchPersonalQuota({ force = false } = {}) {
  const now = Date.now();
  const cachedFresh = personalQuotaCache && now - personalQuotaCacheAt < PERSONAL_QUOTA_CACHE_MS;
  if (!force && cachedFresh) return personalQuotaCache;
  if (!force && isSarahVoiceNetworkPaused()) {
    if (personalQuotaCache) return personalQuotaCache;
    return { quota: {}, deferred: true };
  }
  if (!force && personalQuotaInflight) return personalQuotaInflight;

  personalQuotaInflight = (async () => {
    const res = await apiRequest('/api/personal-sarah/quota', { silent: true });
    const out = res.error
      ? { error: res.error, code: res.code, status: res.status }
      : { quota: res.data || {} };
    if (!res.error) {
      personalQuotaCache = out;
      personalQuotaCacheAt = Date.now();
    } else if (/INSUFFICIENT_RESOURCES|Failed to fetch|NetworkError/i.test(String(res.error))) {
      if (personalQuotaCache) return personalQuotaCache;
    }
    return out;
  })().finally(() => {
    personalQuotaInflight = null;
  });

  return personalQuotaInflight;
}

export async function fetchPersonalUsageExport() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/usage/export?format=json', { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { export: res.data || {} };
}

export async function fetchPersonalWorkDeliverables(sessionId) {
  const id = String(sessionId || '').trim();
  if (!id) return { error: 'Session id required' };
  const res = await apiRequest(`/api/personal-sarah/sessions/${encodeURIComponent(id)}/work/deliverables`, {
    silent: true,
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { deliverables: res.data?.deliverables || [], files: res.data?.files || [] };
}

export async function fetchPersonalWorkApprovals(sessionId) {
  const id = String(sessionId || '').trim();
  if (!id) return { error: 'Session id required' };
  const res = await apiRequest(`/api/personal-sarah/sessions/${encodeURIComponent(id)}/work/approvals`, { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { approvals: res.data?.approvals || [] };
}

export async function resolvePersonalWorkApproval(sessionId, approvalId, body = {}) {
  const sid = String(sessionId || '').trim();
  const aid = String(approvalId || '').trim();
  if (!sid || !aid) return { error: 'Session id and approval id required' };
  const res = await apiRequest(
    `/api/personal-sarah/sessions/${encodeURIComponent(sid)}/work/approvals/${encodeURIComponent(aid)}/resolve`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
  if (res.error) return { error: res.error, code: res.code, status: res.status, data: res.data };
  return {
    session: res.data?.session,
    approval: res.data?.approval,
    resumed: Boolean(res.data?.resumed),
  };
}

export async function fetchPersonalWorkDeliverable(sessionId, deliverableId) {
  const sid = String(sessionId || '').trim();
  const did = String(deliverableId || '').trim();
  if (!sid || !did) return { error: 'Session id and deliverable id required' };
  const res = await apiRequest(
    `/api/personal-sarah/sessions/${encodeURIComponent(sid)}/work/deliverables/${encodeURIComponent(did)}`,
    { silent: true }
  );
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { deliverable: res.data?.deliverable };
}

/** SDP-03 — list Sarah Document Studio PDFs for signed-in user. */
export async function fetchPersonalDocumentDeliverables({ limit = 40 } = {}) {
  if (!signedInUser) return { error: 'Sign in to view documents', code: 'AUTH_REQUIRED' };
  const cap = Math.min(Math.max(Number(limit) || 40, 1), 50);
  const res = await apiRequest(`/api/personal-sarah/deliverables?limit=${encodeURIComponent(String(cap))}`, {
    silent: true,
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { deliverables: Array.isArray(res.data?.deliverables) ? res.data.deliverables : [] };
}

/** SDP-01 — authenticated PDF download (Sarah Document Studio). */
export async function fetchPersonalDocumentPdf(deliverableId) {
  const id = String(deliverableId || '').trim();
  if (!id) return { error: 'Deliverable id required' };
  if (!signedInUser) return { error: 'Sign in to download', code: 'AUTH_REQUIRED' };
  const path = `/api/personal-sarah/deliverables/${encodeURIComponent(id)}/content`;
  try {
    const finalOptions = await withAuthHeaders({
      method: 'GET',
      headers: { Accept: 'application/pdf' },
    });
    const res = await fetch(buildApiUrl(path), finalOptions);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return {
        error: data.error || 'Download failed',
        code: data.code,
        status: res.status,
      };
    }
    const blob = await res.blob();
    const cd = res.headers.get('content-disposition') || '';
    const fnMatch = cd.match(/filename="([^"]+)"/i);
    const fileName = fnMatch ? fnMatch[1] : 'document.pdf';
    return { blob, fileName };
  } catch (err) {
    return { error: err.message || 'Download failed' };
  }
}

/** SDP — Word (.doc) export from stored document markdown. */
export async function fetchPersonalDocumentWord(deliverableId) {
  const id = String(deliverableId || '').trim();
  if (!id) return { error: 'Deliverable id required' };
  if (!signedInUser) return { error: 'Sign in to download', code: 'AUTH_REQUIRED' };
  const path = `/api/personal-sarah/deliverables/${encodeURIComponent(id)}/word`;
  try {
    const finalOptions = await withAuthHeaders({
      method: 'GET',
      headers: { Accept: 'application/msword' },
    });
    const res = await fetch(buildApiUrl(path), finalOptions);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return {
        error: data.error || 'Word download failed',
        code: data.code,
        status: res.status,
      };
    }
    const blob = await res.blob();
    const cd = res.headers.get('content-disposition') || '';
    const fnMatch = cd.match(/filename="([^"]+)"/i);
    const fileName = fnMatch ? fnMatch[1] : 'document.doc';
    return { blob, fileName };
  } catch (err) {
    return { error: err?.message || 'Word download failed' };
  }
}

export async function fetchPersonalWorkReport(sessionId) {
  const id = String(sessionId || '').trim();
  if (!id) return { error: 'Session id required' };
  const res = await apiRequest(`/api/personal-sarah/sessions/${encodeURIComponent(id)}/work/report`, { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { report: res.data?.report, workCompletedAt: res.data?.workCompletedAt, sessionId: id };
}

export async function patchPersonalWorkSettings(sessionId, settings) {
  const id = String(sessionId || '').trim();
  if (!id) return { error: 'Session id required' };
  const res = await apiRequest(`/api/personal-sarah/sessions/${encodeURIComponent(id)}/work/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ settings }),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { session: res.data?.session, settings: res.data?.settings };
}

export async function fetchPersonalWorkHome() {
  const res = await apiRequest('/api/personal-sarah/work/home', { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { dashboard: res.data?.dashboard || {} };
}

export async function fetchPersonalWorkEstimate(sessionId) {
  const id = String(sessionId || '').trim();
  if (!id) return { error: 'Session id required' };
  const res = await apiRequest(`/api/personal-sarah/sessions/${encodeURIComponent(id)}/work/estimate`, { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { workBudget: res.data?.workBudget };
}

export async function submitPersonalWorkSession(sessionId) {
  const id = String(sessionId || '').trim();
  if (!id) return { error: 'Session id required' };
  const res = await apiRequest(`/api/personal-sarah/sessions/${encodeURIComponent(id)}/work/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status, data: res.data };
  return {
    session: res.data?.session,
    quota: res.data?.quota,
    workBudget: res.data?.workBudget,
    workRun: res.data?.workRun,
    workPaused: res.data?.workPaused,
  };
}

export async function cancelPersonalWorkSession(sessionId) {
  const id = String(sessionId || '').trim();
  if (!id) return { error: 'Session id required' };
  const res = await apiRequest(`/api/personal-sarah/sessions/${encodeURIComponent(id)}/work/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
    silent: true,
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status, data: res.data };
  return {
    session: res.data?.session,
    quota: res.data?.quota,
    released: res.data?.released,
    alreadyCancelled: res.data?.alreadyCancelled,
  };
}

export async function createPersonalReminder(body = {}) {
  const res = await apiRequest('/api/personal-sarah/reminders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { reminder: res.data?.reminder };
}

export async function pollDuePersonalReminders() {
  const res = await apiRequest('/api/personal-sarah/reminders/due', { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { delivered: res.data?.delivered ?? 0, items: res.data?.items || [] };
}

export async function fetchPersonalReminders({ limit = 50 } = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const cap = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const res = await apiRequest(`/api/personal-sarah/reminders?limit=${cap}`, { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { reminders: res.data?.reminders || [] };
}

export async function fetchPersonalSarahTasks({ limit = 50, status } = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const cap = Math.min(Math.max(Number(limit) || 50, 1), 100);
  let path = `/api/personal-sarah/tasks?limit=${cap}`;
  if (status) path += `&status=${encodeURIComponent(status)}`;
  const res = await apiRequest(path, { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { tasks: res.data?.tasks || [] };
}

export async function createPersonalSarahTask(body = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { task: res.data?.task };
}

export async function fetchEducationMarketOptions(countryCode) {
  const cc = String(countryCode || getConsumerMarketCountryCode() || 'ZA').slice(0, 4);
  const res = await apiRequest(`/api/platform/education/market-options?country=${encodeURIComponent(cc)}`, {
    silent: true,
  });
  if (res.error) return res;
  return { options: res.data?.options || res.options, status: res.status };
}

export async function fetchLearnerProfile() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/learning/profile', { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { profile: res.data?.profile || null };
}

export async function saveLearnerProfile(body = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/learning/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { profile: res.data?.profile };
}

export async function fetchLearningSessions({ limit = 48 } = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const qs = new URLSearchParams();
  if (limit) qs.set('limit', String(limit));
  const res = await apiRequest(`/api/personal-sarah/learning/sessions?${qs}`, { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { sessions: res.data?.sessions || [] };
}

export async function fetchLearningSession(learningSessionId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = encodeURIComponent(String(learningSessionId || '').trim());
  if (!id) return { error: 'Session id required' };
  const res = await apiRequest(`/api/personal-sarah/learning/sessions/${id}`, { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { session: res.data?.session };
}

export async function createLearningSession(body = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/learning/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return {
    learningSession: res.data?.learningSession,
    learningSessionId: res.data?.learningSession?.learningSessionId,
    chatSessionId: res.data?.chatSessionId,
  };
}

export async function sendLearningSessionMessage(learningSessionId, message, options = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = encodeURIComponent(String(learningSessionId || '').trim());
  const attachments = Array.isArray(options.attachments) ? options.attachments : [];
  const res = await apiRequest(`/api/personal-sarah/learning/sessions/${id}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, attachments }),
    timeoutMs: 120000,
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return {
    reply: res.data?.reply,
    learningUi: res.data?.learningUi,
    sessionId: res.data?.sessionId,
  };
}

export async function submitLearningAttempt(learningSessionId, answer) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = encodeURIComponent(String(learningSessionId || '').trim());
  const res = await apiRequest(`/api/personal-sarah/learning/sessions/${id}/attempts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answer }),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return res.data || {};
}

export async function fetchLearningProgress() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/learning/progress', { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return res.data || {};
}

export async function searchEducationNodes(q = '') {
  const qs = new URLSearchParams();
  if (q) qs.set('q', q);
  const res = await apiRequest(`/api/platform/education/nodes/search?${qs}`, { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return { nodes: res.data?.nodes || [] };
}

export async function fetchPersonalSarahTaskWorkspace(taskId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(taskId || '').trim();
  if (!id) return { error: 'Task id required', code: 'TASK_ID_REQUIRED' };
  const res = await apiRequest(`/api/personal-sarah/tasks/${encodeURIComponent(id)}/workspace`, { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return {
    task: res.data?.task,
    session: res.data?.session,
    networkMatch: res.data?.networkMatch || null,
    knowledge: res.data?.knowledge || null,
  };
}

export async function fetchTaskPersonalisation() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/tasks/personalisation', { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return res.data || {};
}

export async function savePersonalTaskTemplate(taskId, name) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(taskId || '').trim();
  if (!id) return { error: 'Task id required', code: 'TASK_ID_REQUIRED' };
  const res = await apiRequest(`/api/personal-sarah/tasks/${encodeURIComponent(id)}/save-template`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(name ? { name } : {}),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { template: res.data?.template };
}

export async function createPersonalTaskFromTemplate(templateId, body = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/tasks/from-template', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ templateId, ...body }),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { task: res.data?.task };
}

export async function createPersonalTaskFromRoutine(taskType, body = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/tasks/from-routine', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taskType, ...body }),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { task: res.data?.task };
}

export async function regeneratePersonalSarahTaskIntelligence(taskId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(taskId || '').trim();
  if (!id) return { error: 'Task id required', code: 'TASK_ID_REQUIRED' };
  const res = await apiRequest(`/api/personal-sarah/tasks/${encodeURIComponent(id)}/intelligence`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { task: res.data?.task };
}

export async function searchPersonalTaskOrganisations(q) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const query = String(q || '').trim();
  if (query.length < 2) return { matches: [], query };
  const res = await apiRequest(
    `/api/personal-sarah/tasks/network-search?${new URLSearchParams({ q: query })}`,
    { silent: true }
  );
  if (res.error) return { error: res.error, matches: [] };
  return res.data || { matches: [] };
}

export async function sendPersonalSarahTaskMessage(taskId, message) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(taskId || '').trim();
  const text = String(message || '').trim();
  if (!id || !text) return { error: 'Task id and message required', code: 'TASK_CHAT_INVALID' };
  const res = await apiRequest(`/api/personal-sarah/tasks/${encodeURIComponent(id)}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: text }),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { task: res.data?.task, session: res.data?.session, reply: res.data?.reply };
}

export async function updatePersonalSarahTask(taskId, patch = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(taskId || '').trim();
  if (!id) return { error: 'Task id required', code: 'TASK_ID_REQUIRED' };
  const res = await apiRequest(`/api/personal-sarah/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { task: res.data?.task };
}

export async function pollSarahNewsDelivery() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/news/deliver/poll', { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  const body = res.data || {};
  return {
    briefings: body.briefings || [],
    breaking: body.breaking || [],
    dueSlots: body.dueSlots || [],
  };
}

export async function checkPersonalReminderGeofence({ lat, lng } = {}) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return { error: 'lat and lng required', code: 'GEO_INVALID' };
  }
  const res = await apiRequest('/api/personal-sarah/reminders/geo-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lat: Number(lat), lng: Number(lng) }),
    silent: true,
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return { delivered: res.data?.delivered ?? 0, items: res.data?.items || [], geo: res.data?.geo ?? 0 };
}

function readSarahHomePrefs() {
  try {
    const raw = sessionStorage.getItem('sarah.home.prefs');
    return raw ? JSON.parse(raw) : { dismissed: [], pinned: [], staticHome: false };
  } catch {
    return { dismissed: [], pinned: [], staticHome: false };
  }
}

export function saveSarahHomePrefsLocal(prefs) {
  try {
    sessionStorage.setItem('sarah.home.prefs', JSON.stringify(prefs || {}));
  } catch {
    /* ignore */
  }
}

export async function patchPersonalKnowledgeSection(sectionKey, body) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const key = String(sectionKey || '').trim();
  if (!key) return { error: 'Section required', code: 'SECTION_REQUIRED' };
  const res = await apiRequest(`/api/personal-knowledge/sections/${encodeURIComponent(key)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  if (res.error) return { error: res.error, code: res.code };
  return { section: res.data?.section };
}

export async function patchPersonalKnowledgeDocument(docId, body) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(docId || '').trim();
  if (!id) return { error: 'Document required', code: 'DOC_REQUIRED' };
  const res = await apiRequest(`/api/personal-knowledge/documents/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  if (res.error) return { error: res.error, code: res.code };
  return { document: res.data?.document };
}

export async function upsertPersonalKnowledgeSection(sectionKey, body) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const key = String(sectionKey || '').trim();
  if (!key) return { error: 'Section required', code: 'SECTION_REQUIRED' };
  const res = await apiRequest(`/api/personal-knowledge/sections/${encodeURIComponent(key)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  if (res.error) return { error: res.error, code: res.code };
  return { section: res.data?.section };
}

export async function fetchPersonalKnowledgeSections() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-knowledge/sections', { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return { sections: res.data?.sections || [] };
}

export async function createPersonalKnowledgeDocumentUpload(meta = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-knowledge/documents/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(meta),
  });
  if (res.error) return { error: res.error, code: res.code };
  return { upload: res.data?.upload || res.data?.data?.upload };
}

export async function uploadPersonalKnowledgeDocument(file, meta = {}, { timeoutMs = 180000 } = {}) {
  if (!file) return { error: 'No file' };
  const init = await createPersonalKnowledgeDocumentUpload({
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    byteLength: file.size,
    sectionKey: meta.sectionKey || '',
    sarahMayUse: meta.sarahMayUse !== false,
  });
  if (init.error) return init;
  const upload = init.upload;
  if (!upload?.uploadUrl || !upload?.token) return { error: 'Upload could not start' };
  const uploadUrl = sameOriginApiUrl(upload.uploadUrl);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const putOpts = await withAuthHeaders({
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
      signal: controller?.signal,
    });
    const putRes = await fetch(uploadUrl, putOpts);
    const putData = await putRes.json().catch(() => ({}));
    if (!putRes.ok) {
      const { message, code } = normalizeApiErrorBody(putData, putRes.status);
      return { error: message, code, status: putRes.status };
    }
    return { document: putData.document || putData.data?.document };
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { error: 'Upload timed out — try a smaller file.', code: 'UPLOAD_TIMEOUT' };
    }
    throw err;
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

export async function fetchPersonalKnowledgeDocuments() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-knowledge/documents', { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return { documents: res.data?.documents || [] };
}

export async function deletePersonalKnowledgeDocument(docId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(docId || '').trim();
  if (!id) return { error: 'Document required', code: 'DOC_REQUIRED' };
  const res = await apiRequest(`/api/personal-knowledge/documents/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (res.error) return { error: res.error, code: res.code };
  return res.data || { deleted: true };
}

export async function fetchPersonalKnowledgeDocument(docId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(docId || '').trim();
  if (!id) return { error: 'Document required', code: 'DOC_REQUIRED' };
  const res = await apiRequest(`/api/personal-knowledge/documents/${encodeURIComponent(id)}`, { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return { document: res.data?.document };
}

export async function fetchPersonalKnowledgeDocumentProcessing(docId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(docId || '').trim();
  if (!id) return { error: 'Document required', code: 'DOC_REQUIRED' };
  const res = await apiRequest(`/api/personal-knowledge/documents/${encodeURIComponent(id)}/processing`, { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return {
    document: res.data?.document,
    job: res.data?.job,
  };
}

export async function retryPersonalKnowledgeDocumentProcessing(docId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(docId || '').trim();
  if (!id) return { error: 'Document required', code: 'DOC_REQUIRED' };
  const res = await apiRequest(`/api/personal-knowledge/documents/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (res.error) return { error: res.error, code: res.code };
  return { document: res.data?.document, job: res.data?.job };
}

export async function searchPersonalKnowledge(query, opts = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const q = String(query || '').trim();
  if (!q) return { error: 'Enter a search phrase', code: 'QUERY_REQUIRED' };
  const res = await apiRequest('/api/personal-knowledge/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: q,
      scope: opts.scope || 'all',
      limit: opts.limit || 8,
    }),
  });
  if (res.error) return { error: res.error, code: res.code };
  return { result: res.data };
}

export async function fetchPersonalKnowledgeMemories() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-knowledge/memories', { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return { memories: res.data?.memories || [] };
}

export async function upsertPersonalKnowledgeMemory(body = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const memoryId = String(body.memoryId || body.id || '').trim();
  const path = memoryId
    ? `/api/personal-knowledge/memories/${encodeURIComponent(memoryId)}`
    : '/api/personal-knowledge/memories';
  const res = await apiRequest(path, {
    method: memoryId ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.error) return { error: res.error, code: res.code };
  return { memory: res.data?.memory };
}

export async function fetchPersonalKnowledgeShareCatalog() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-knowledge/shares/catalog', { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return res.data || {};
}

export async function fetchPersonalKnowledgeShares() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-knowledge/shares', { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return { shares: res.data?.shares || [] };
}

export async function createPersonalKnowledgeShare(body = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-knowledge/shares', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  if (res.error) return { error: res.error, code: res.code };
  return { share: res.data?.share };
}

export async function revokePersonalKnowledgeShare(shareId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(shareId || '').trim();
  if (!id) return { error: 'Share id required', code: 'SHARE_ID_REQUIRED' };
  const res = await apiRequest(`/api/personal-knowledge/shares/${encodeURIComponent(id)}/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (res.error) return { error: res.error, code: res.code };
  return { share: res.data?.share };
}

export async function deletePersonalKnowledgeMemory(memoryId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(memoryId || '').trim();
  if (!id) return { error: 'Memory id required', code: 'MEMORY_ID_REQUIRED' };
  const res = await apiRequest(`/api/personal-knowledge/memories/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (res.error) return { error: res.error, code: res.code };
  return res.data || { deleted: true };
}

export async function fetchSarahNewsProfile() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/news/profile', { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  const body = res.data || {};
  return { profile: body.profile ?? body.data?.profile ?? null };
}

export async function saveSarahNewsProfile(profile) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const res = await apiRequest('/api/personal-sarah/news/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile || {}),
  });
  if (res.error) return { error: res.error, code: res.code };
  const body = res.data || {};
  return { profile: body.profile ?? body.data?.profile ?? profile };
}

export async function fetchSarahNewsAds() {
  const res = await apiRequest('/api/personal-sarah/news/ads', { silent: true, timeoutMs: 20000 });
  if (res.error) return { error: res.error, ads: [] };
  const body = res.data || {};
  const ads = body.ads ?? body.data?.ads ?? res.ads ?? [];
  return { ads: Array.isArray(ads) ? ads : [] };
}

export async function fetchSarahNewsEdition(slot = '', { refresh = false } = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const qs = new URLSearchParams();
  if (slot) qs.set('slot', slot);
  if (refresh) qs.set('refresh', '1');
  const q = qs.toString() ? `?${qs.toString()}` : '';
  const res = await apiRequest(`/api/personal-sarah/news/editions/latest${q}`, {
    silent: true,
    timeoutMs: 90000,
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  const body = res.data || {};
  return { edition: body.edition ?? body.data?.edition, profile: body.profile };
}

export async function fetchSarahNewsStory(storyId, slot = '') {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = encodeURIComponent(String(storyId || '').trim());
  if (!id) return { error: 'storyId required', code: 'INVALID_REQUEST' };
  const q = slot ? `?slot=${encodeURIComponent(slot)}` : '';
  const res = await apiRequest(`/api/personal-sarah/news/stories/${id}${q}`, {
    silent: true,
    timeoutMs: 25000,
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  const body = res.data || {};
  return { story: body.story ?? body.data?.story, edition: body.edition };
}

export async function fetchSarahHomeCards(mode = 'chat') {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const prefs = readSarahHomePrefs();
  const qs = new URLSearchParams({
    mode: mode === 'work' ? 'work' : 'chat',
    static: prefs.staticHome ? '1' : '0',
  });
  if (prefs.dismissed?.length) qs.set('dismissed', prefs.dismissed.join(','));
  if (prefs.pinned?.length) qs.set('pinned', prefs.pinned.join(','));
  const res = await apiRequest(`/api/personal-sarah/home/cards?${qs}`, { silent: true });
  if (res.error) return { error: res.error, code: res.code };
  return {
    greeting: res.data?.greeting,
    cards: res.data?.cards || [],
    moreCards: res.data?.moreCards || [],
    mode: res.data?.mode,
    signals: res.data?.signals,
  };
}

export async function fetchRevenuePublicConfig() {
  const res = await apiRequest('/api/revenue/config/public', { silent: true });
  if (res.error) return { error: res.error };
  return { config: res.data || {} };
}

let mySubscriptionInflight = null;
let mySubscriptionCache = null;
let mySubscriptionCacheAt = 0;
const MY_SUBSCRIPTION_CACHE_MS = 45_000;

export async function fetchMySubscription({ force = false } = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const now = Date.now();
  if (!force && mySubscriptionCache && now - mySubscriptionCacheAt < MY_SUBSCRIPTION_CACHE_MS) {
    return mySubscriptionCache;
  }
  if (!force && mySubscriptionInflight) return mySubscriptionInflight;

  mySubscriptionInflight = (async () => {
    const res = await apiRequest('/api/revenue/subscription/me', { silent: true });
    const out = res.error
      ? { error: res.error, code: res.code }
      : { subscription: res.data?.subscription, entitlement: res.data?.entitlement };
    if (!res.error) {
      mySubscriptionCache = out;
      mySubscriptionCacheAt = Date.now();
    } else if (mySubscriptionCache) return mySubscriptionCache;
    return out;
  })().finally(() => {
    mySubscriptionInflight = null;
  });

  return mySubscriptionInflight;
}

export async function checkoutConsumerPlan(skuId, opts = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(skuId || '').trim();
  if (!id) return { error: 'Plan required', code: 'SKU_REQUIRED' };
  const returnUrl =
    String(opts.returnUrl || '').trim() ||
    (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '');
  const res = await apiRequest('/api/revenue/subscription/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      skuId: id,
      returnUrl: returnUrl || undefined,
      userConfirmedDowngrade: Boolean(opts.userConfirmedDowngrade),
    }),
  });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  const data = res.data || {};
  return {
    provider: data.provider,
    completed: Boolean(data.completed),
    reference: data.reference,
    authorizationUrl: data.authorizationUrl,
    subscription: data.subscription,
    entitlement: data.entitlement,
    checkoutKind: data.checkoutKind,
    creditsAdded: data.creditsAdded,
    topUpBalanceCredits: data.topUpBalanceCredits,
  };
}

export async function verifyConsumerCheckout(reference) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const ref = String(reference || '').trim();
  if (!ref) return { error: 'Reference required', code: 'REFERENCE_REQUIRED' };
  const qs = new URLSearchParams({ reference: ref });
  const res = await apiRequest(`/api/revenue/subscription/checkout/verify?${qs}`, { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  return {
    ok: true,
    subscription: res.data?.subscription,
    entitlement: res.data?.entitlement,
    duplicate: res.data?.duplicate,
    checkoutKind: res.data?.checkoutKind,
    creditsAdded: res.data?.creditsAdded,
    topUpBalanceCredits: res.data?.topUpBalanceCredits,
  };
}

export async function fetchPersonalSession(sessionId) {
  const id = String(sessionId || '').trim();
  if (!id) return { error: 'Session id required' };
  const res = await apiRequest(`/api/personal-sarah/sessions/${encodeURIComponent(id)}`, { silent: true });
  if (res.error) return { error: res.error, code: res.code, status: res.status };
  const session = res.data?.session;
  if (session?.id) persistSessionId(session.id);
  return { session };
}

export async function sendPersonalMessage(message, options = {}) {
  const text = String(message || '').trim();
  const attachments = Array.isArray(options.attachments) ? options.attachments : [];
  if (!text && !attachments.length) return { error: 'Message is empty' };
  if (!signedInUser) return { error: 'Sign in to chat with Personal Sarah', code: 'AUTH_REQUIRED' };
  if (!consumerProfile) {
    try {
      await ensureConsumerProfile();
    } catch (err) {
      return { error: err.message || 'Could not set up your Sarah profile', code: 'CONSUMER_PROFILE_REQUIRED' };
    }
  }

  const sessionId = options.sessionId ?? readSessionId();
  const res = await apiRequest('/api/personal-sarah/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: text,
      attachments,
      sessionId,
      preferences: options.work ? { mode: 'work' } : null,
    }),
  });
  if (res.error) {
    if (res.status === 401 || res.code === 'UNAUTHORIZED') {
      setConnectionState('auth_required', res.error);
    } else if (res.status >= 500) {
      setConnectionState('error', res.error);
    }
    const code = res.code || res.data?.code;
    const quota =
      code === 'CHAT_QUOTA_EXCEEDED'
        ? { usage: res.data?.usage, limit: res.data?.limit, dayKey: res.data?.dayKey }
        : res.data?.quota;
    return {
      error: res.error,
      code,
      status: res.status,
      quota,
      creditsShadow: res.data?.creditsShadow,
      resumeHint: res.data?.resumeHint,
    };
  }
  const payload = res.data || {};
  if (payload.sessionId) persistSessionId(payload.sessionId);
  await checkApiHealth();
  return {
    reply: payload.reply || '…',
    sessionId: payload.sessionId || sessionId,
    mode: payload.mode,
    quota: payload.quota,
    creditsLast: payload.creditsLast,
    creditsShadow: payload.creditsShadow,
    recommendationsUi: payload.recommendationsUi || null,
    actions: Array.isArray(payload.actions) ? payload.actions : [],
    documentDeliverables: Array.isArray(payload.documentDeliverables)
      ? payload.documentDeliverables
      : [],
    workCompleted: Boolean(payload.workCompleted),
  };
}

function authErrorMessage(err) {
  const code = err?.code || '';
  const map = {
    'auth/invalid-credential': 'Invalid email or password.',
    'auth/user-not-found': 'No account with that email.',
    'auth/email-already-in-use': 'Email already registered — sign in instead.',
    'auth/weak-password': 'Password should be at least 6 characters.',
  };
  return map[code] || err?.message || 'Authentication failed';
}

export async function signIn(email, password) {
  if (!auth) return { error: 'Live mode not available' };
  try {
    const cred = await signInWithEmailAndPassword(auth, String(email).trim(), password);
    signedInUser = cred.user;
    await ensureConsumerProfile();
    await checkApiHealth();
    return { user: cred.user, profile: consumerProfile };
  } catch (err) {
    return { error: authErrorMessage(err) };
  }
}

export async function signUp({ email, password }) {
  if (!auth) return { error: 'Live mode not available' };
  try {
    const cred = await createUserWithEmailAndPassword(auth, String(email).trim(), password);
    signedInUser = cred.user;
    await ensureConsumerProfile({
      email: String(email).trim(),
    });
    await checkApiHealth();
    return { user: cred.user, profile: consumerProfile };
  } catch (err) {
    return { error: authErrorMessage(err) };
  }
}

export async function signOutUser() {
  if (auth) await signOut(auth);
  signedInUser = null;
  consumerProfile = null;
  setConnectionState('auth_required');
}

export async function fetchChatConversations(filter = 'all') {
  const qs = filter && filter !== 'all' ? `?filter=${encodeURIComponent(filter)}` : '';
  return apiRequest(`/api/chat/conversations${qs}`);
}

/**
 * SNET-01b — live Discover directory (published Sarah Network businesses).
 * Public read: works signed out (the server only returns listed, non-suspended entries).
 */
/** Live Status feed — tenant posts from Company Portal. */
export async function fetchStatusFeed({ limit = 40, offset = 0, silent = true, timeoutMs = 60_000 } = {}) {
  const params = new URLSearchParams();
  if (limit) params.set('limit', String(limit));
  if (offset) params.set('offset', String(offset));
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest(`/api/network/v1/status-feed${qs}`, { silent, timeoutMs, feedRequest: true });
}

export async function searchConsumers(q) {
  const needle = String(q || '').trim();
  if (needle.length < 2) return { users: [] };
  return apiRequest(`/api/users/search?q=${encodeURIComponent(needle)}`, { silent: true });
}

export async function fetchConsumerFollowing() {
  const ready = await ensureConsumerReady();
  if (ready.error) return ready;
  return apiRequest('/api/users/following', { silent: true });
}

export async function followConsumer(targetUid) {
  const ready = await ensureConsumerReady();
  if (ready.error) return ready;
  const id = String(targetUid || '').trim();
  return apiRequest(`/api/users/follow/${encodeURIComponent(id)}`, { method: 'POST' });
}

export async function unfollowConsumer(targetUid) {
  const ready = await ensureConsumerReady();
  if (ready.error) return ready;
  const id = String(targetUid || '').trim();
  return apiRequest(`/api/users/follow/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function toggleFollowConsumer(targetUid) {
  const id = String(targetUid || '').trim();
  if (!id) return { error: 'User id required' };
  const pub = await fetchPublicConsumerProfile(id);
  if (pub.error) return pub;
  const profile = pub.data?.profile ?? pub.data?.data?.profile;
  if (profile?.viewerFollows) return unfollowConsumer(id);
  return followConsumer(id);
}

export async function fetchPublicConsumerProfile(uid) {
  const id = String(uid || '').trim();
  if (!id) return { error: 'Profile id required', code: 'UID_REQUIRED' };
  return apiRequest(`/api/users/public/${encodeURIComponent(id)}`, { silent: true });
}

export async function fetchMyConsumerStatusPosts({ limit = 50 } = {}) {
  const ready = await ensureConsumerReady();
  if (ready.error) return ready;
  const params = new URLSearchParams();
  if (limit) params.set('limit', String(limit));
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest(`/api/network/v1/consumer-status-posts/mine${qs}`, { timeoutMs: 60_000 });
}

export async function reactToStatusFeedPost(postId) {
  return apiRequest(`/api/network/v1/status-posts/${encodeURIComponent(postId)}/react`, { method: 'POST' });
}

export async function fetchStatusFeedComments(postId, { limit = 200 } = {}) {
  const id = String(postId || '').trim();
  if (!id) return { error: 'Post id required', code: 'POST_ID_REQUIRED' };
  const ready = await ensureConsumerReady();
  if (ready.error) return ready;
  const params = new URLSearchParams();
  if (limit) params.set('limit', String(limit));
  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await apiRequest(`/api/network/v1/status-posts/${encodeURIComponent(id)}/comments${qs}`, {
    silent: true,
    timeoutMs: 45_000,
  });
  if (!res.error) {
    const comments = res.data?.data?.comments ?? res.data?.comments ?? [];
    return { data: { comments: Array.isArray(comments) ? comments : [] }, status: res.status };
  }
  return res;
}

export async function createStatusFeedComment(postId, payload = {}) {
  const body = String(payload.body || '').trim();
  if (!body) return { error: 'Comment is empty' };
  const ready = await ensureConsumerReady();
  if (ready.error) return ready;
  const res = await apiRequest(`/api/network/v1/status-posts/${encodeURIComponent(postId)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      body,
      parentCommentId: payload.parentCommentId || null,
    }),
  });
  if (!res.error) {
    const comment = res.data?.data?.comment ?? res.data?.comment;
    return { data: { comment }, status: res.status };
  }
  return res;
}

export async function ensureConsumerReady() {
  const session = await waitForLiveSession(8000);
  if (!session.ok) return { error: session.error, code: session.code || 'AUTH_REQUIRED' };
  try {
    const email = signedInUser.email || '';
    const guessName = email.split('@')[0]?.replace(/[._-]+/g, ' ')?.trim() || 'Member';
    await ensureConsumerProfile({
      email,
      firstName: consumerProfile?.firstName || guessName.split(/\s+/)[0] || 'Member',
      lastName: consumerProfile?.lastName || guessName.split(/\s+/).slice(1).join(' ') || 'Member',
      preferredName: consumerProfile?.preferredName || guessName.split(/\s+/)[0] || 'Member',
      popiaConsentVersion: POPIA_CONSENT_VERSION,
    });
    return { ok: true, profile: consumerProfile };
  } catch (err) {
    return {
      error: err.message || 'Could not set up your Sarah profile',
      code: 'CONSUMER_PROFILE_REQUIRED',
    };
  }
}

export async function createConsumerStatusPost(payload = {}, { skipReady = false, timeoutMs = 120_000 } = {}) {
  if (!skipReady) {
    const ready = await ensureConsumerReady();
    if (ready.error) return ready;
  }
  let res = await apiRequest('/api/network/v1/consumer-status-posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
    timeoutMs,
  });
  if (
    res.error &&
    (res.code === 'CONSUMER_PROFILE_REQUIRED' || res.status === 403) &&
    /profile required|bootstrap/i.test(String(res.error || ''))
  ) {
    const email = signedInUser?.email || '';
    const guessName = email.split('@')[0]?.replace(/[._-]+/g, ' ')?.trim() || 'Member';
    const boot = await bootstrapConsumerProfile({
      email,
      firstName: consumerProfile?.firstName || guessName.split(/\s+/)[0] || 'Member',
      lastName: consumerProfile?.lastName || guessName.split(/\s+/).slice(1).join(' ') || 'Member',
      preferredName: consumerProfile?.preferredName || guessName.split(/\s+/)[0] || 'Member',
      popiaConsentVersion: POPIA_CONSENT_VERSION,
    });
    if (boot.error) {
      return { error: boot.error || ready.error, code: boot.code || 'CONSUMER_PROFILE_REQUIRED' };
    }
    await refreshConsumerProfile();
    res = await apiRequest('/api/network/v1/consumer-status-posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
      timeoutMs,
    });
  }
  if (!res.error) {
    const post = res.data?.data?.post ?? res.data?.post;
    return { data: { post }, status: res.status };
  }
  return res;
}

export async function updateConsumerStatusPost(postId, payload = {}) {
  const ready = await ensureConsumerReady();
  if (ready.error) return ready;
  const id = String(postId || '').trim();
  if (!id) return { error: 'Post id required.', code: 'POST_ID_REQUIRED' };
  const res = await apiRequest(`/api/network/v1/consumer-status-posts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
    timeoutMs: 60_000,
  });
  if (!res.error) {
    const post = res.data?.data?.post ?? res.data?.post;
    return { data: { post }, status: res.status };
  }
  return res;
}

export async function deleteConsumerStatusPost(postId) {
  const ready = await ensureConsumerReady();
  if (ready.error) return ready;
  const id = String(postId || '').trim();
  if (!id) return { error: 'Post id required.', code: 'POST_ID_REQUIRED' };
  const res = await apiRequest(`/api/network/v1/consumer-status-posts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.error) {
    const data = res.data?.data ?? res.data;
    return { data, status: res.status };
  }
  return res;
}

export async function uploadProfileCover(file) {
  if (!file) return { error: 'Choose an image file.' };
  const form = new FormData();
  form.append('file', file);
  const headers = {};
  await auth.authStateReady();
  const user = auth?.currentUser;
  if (user) {
    const token = await user.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  try {
    const res = await fetch(buildApiUrl('/api/auth/profile-cover'), {
      method: 'POST',
      headers,
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data.error || `Upload failed (${res.status})`, code: data.code, status: res.status };
    }
    if (data.profile?.coverURL) {
      consumerProfile = { ...(consumerProfile || {}), coverURL: data.profile.coverURL };
    }
    await refreshConsumerProfile();
    notifyAuth();
    return { data };
  } catch (err) {
    return { error: err.message || 'Upload failed' };
  }
}

export async function recordDiscoverProfileView(snId) {
  return apiRequest(`/api/network/v1/entities/${encodeURIComponent(snId)}/metrics/profile-view`, { method: 'POST' });
}

export async function recordDiscoverLead(snId) {
  return apiRequest(`/api/network/v1/entities/${encodeURIComponent(snId)}/metrics/lead`, { method: 'POST' });
}

export async function fetchDiscoverCompanies({
  q = '',
  category = '',
  limit = 50,
  city = '',
  region = '',
  near = '',
  radiusKm = '',
  marketCountry = '',
} = {}) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (category && category !== 'all') params.set('category', category);
  // Phase 2.0 geo filters (server: /api/discover/companies)
  if (city) params.set('city', city);
  if (region) params.set('region', region);
  if (near) params.set('near', near);
  if (near && radiusKm) params.set('radiusKm', String(radiusKm));
  if (marketCountry) params.set('marketCountry', String(marketCountry).slice(0, 4));
  if (limit) params.set('limit', String(limit));
  const qs = params.toString();
  return apiRequest(`/api/discover/companies${qs ? `?${qs}` : ''}`);
}

export async function fetchDiscoverCompany(companyId) {
  const id = String(companyId || '').trim();
  if (!id) return { error: 'Missing business id' };
  return apiRequest(`/api/discover/companies/${encodeURIComponent(id)}`);
}

export async function fetchTenantReviews(companyId, { limit, offset, reviewId, silent } = {}) {
  const id = String(companyId || '').trim();
  if (!id) return { error: 'Missing business id' };
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', String(limit));
  if (offset != null) params.set('offset', String(offset));
  if (reviewId) params.set('reviewId', String(reviewId));
  const qs = params.toString();
  return apiRequest(`/api/discover/companies/${encodeURIComponent(id)}/reviews${qs ? `?${qs}` : ''}`, { silent: Boolean(silent) });
}

export async function fetchCompanyGalleryPosts(companyId, { offset, limit } = {}) {
  const id = String(companyId || '').trim();
  if (!id) return { error: 'Missing business id' };
  const params = new URLSearchParams();
  if (offset != null) params.set('offset', String(offset));
  if (limit != null) params.set('limit', String(limit));
  const qs = params.toString();
  return apiRequest(`/api/discover/companies/${encodeURIComponent(id)}/gallery/posts${qs ? `?${qs}` : ''}`);
}

export async function likeGalleryPost(postId) {
  const id = String(postId || '').trim();
  if (!id) return { error: 'Missing post id' };
  return apiRequest(`/api/discover/gallery/${encodeURIComponent(id)}/like`, { method: 'POST' });
}

export async function fetchGalleryComments(postId, { offset, limit } = {}) {
  const id = String(postId || '').trim();
  if (!id) return { error: 'Missing post id' };
  const params = new URLSearchParams();
  if (offset != null) params.set('offset', String(offset));
  if (limit != null) params.set('limit', String(limit));
  const qs = params.toString();
  return apiRequest(`/api/discover/gallery/${encodeURIComponent(id)}/comments${qs ? `?${qs}` : ''}`);
}

export async function addGalleryComment(postId, body) {
  const id = String(postId || '').trim();
  if (!id) return { error: 'Missing post id' };
  return apiRequest(`/api/discover/gallery/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: String(body || '').trim() }),
  });
}

export async function submitTenantReview(companyId, { rating, body } = {}) {
  const id = String(companyId || '').trim();
  if (!id) return { error: 'Missing business id' };
  const stars = Math.round(Number(rating));
  return apiRequest(`/api/discover/companies/${encodeURIComponent(id)}/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rating: stars, body: String(body || '').trim() }),
  });
}

export async function likeTenantReview(reviewId) {
  const id = String(reviewId || '').trim();
  if (!id) return { error: 'Missing review id' };
  return apiRequest(`/api/discover/reviews/${encodeURIComponent(id)}/like`, { method: 'POST' });
}

export async function replyToTenantReview(reviewId, { body } = {}) {
  const id = String(reviewId || '').trim();
  if (!id) return { error: 'Missing review id' };
  return apiRequest(`/api/discover/reviews/${encodeURIComponent(id)}/replies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body }),
  });
}

export async function likeTenantReviewReply(replyId) {
  const id = String(replyId || '').trim();
  if (!id) return { error: 'Missing reply id' };
  return apiRequest(`/api/discover/review-replies/${encodeURIComponent(id)}/like`, { method: 'POST' });
}

/* ---------- SNET-11 — relationships (follow / subscribe) keyed by SN-ID ---------- */

const SUBSCRIBE_SCOPE = 'sarah_network_subscription';

/** v1 envelope errors are `{ code, message }`; normalise to string + code for the UI. */
function normaliseNetworkResult(res) {
  if (!res.error) return { data: res.data?.data ?? res.data };
  const e = res.error;
  const isObj = typeof e === 'object' && e !== null;
  return {
    error: isObj ? e.message || e.code || 'Request failed' : e,
    code: (isObj && e.code) || res.code,
    status: res.status,
  };
}

async function requireSignedInConsumer() {
  if (!signedInUser) return { error: 'Sign in to continue', code: 'AUTH_REQUIRED' };
  try {
    await ensureConsumerProfile();
  } catch (err) {
    return { error: err.message || 'Could not set up your Sarah profile', code: 'CONSUMER_PROFILE_REQUIRED' };
  }
  return null;
}

/** All of the signed-in user's relationships → `{ connections: [{ snId, state, consent }] }`. */
let connectionsInflight = null;
let connectionsCache = null;
let connectionsCacheAt = 0;
const CONNECTIONS_CACHE_MS = 30_000;

export async function fetchConnections({ force = false } = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const now = Date.now();
  if (!force && connectionsCache && now - connectionsCacheAt < CONNECTIONS_CACHE_MS) {
    return connectionsCache;
  }
  if (!force && connectionsInflight) return connectionsInflight;

  connectionsInflight = (async () => {
    const out = normaliseNetworkResult(await apiRequest('/api/network/v1/connections', { silent: true }));
    const result = out.error ? out : { connections: out.data?.connections || [] };
    if (!out.error) {
      connectionsCache = result;
      connectionsCacheAt = Date.now();
    } else if (connectionsCache) return connectionsCache;
    return result;
  })().finally(() => {
    connectionsInflight = null;
  });

  return connectionsInflight;
}

/**
 * Apply a consumer relationship action (follow | unfollow | unsubscribe | block | …) → `{ connection }`.
 * `subscribe` needs a consent grant — use `subscribeToEntity`.
 */
export async function setEntityRelationship(snId, action, options = {}) {
  const id = String(snId || '').trim();
  if (!id) return { error: 'This business has no Sarah Network ID yet', code: 'SNID_REQUIRED' };
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(
    await apiRequest('/api/network/v1/connections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snId: id, action, grantId: options.grantId || undefined }),
    })
  );
  return out.error ? out : { connection: out.data?.connection };
}

/** Subscribe = standing, entity-scoped consent grant + `subscribe` action (nothing is disclosed by default). */
export async function subscribeToEntity(snId, { disclosedFields = [] } = {}) {
  const id = String(snId || '').trim();
  if (!id) return { error: 'This business has no Sarah Network ID yet', code: 'SNID_REQUIRED' };
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const grantRes = normaliseNetworkResult(
    await apiRequest('/api/sarah-network/grants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snId: id, scope: SUBSCRIBE_SCOPE, disclosedFields }),
    })
  );
  if (grantRes.error) return grantRes;
  const grantId = grantRes.data?.grant?.grantId;
  if (!grantId) return { error: 'Could not record your consent', code: 'GRANT_CREATE_FAILED' };
  const sub = await setEntityRelationship(id, 'subscribe', { grantId });
  if (sub.error) {
    // Do not leave an unused standing grant behind.
    await apiRequest(`/api/sarah-network/grants/${encodeURIComponent(grantId)}/revoke`, { method: 'POST', silent: true });
  }
  return sub;
}

/** Gate 2 — My Organisations: relationships joined to public org cards → `{ organisations, counts }`. */
export async function fetchMyOrganisations() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(await apiRequest('/api/network/v1/my-organisations', { silent: true }));
  return out.error ? out : { organisations: out.data?.organisations || [], counts: out.data?.counts || {} };
}

/** Gate 6 — updates from organisations the user subscribed to (pull feed) → `{ updates }`. */
export async function fetchMyUpdates(limit = 20) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(await apiRequest(`/api/network/v1/my-updates?limit=${encodeURIComponent(limit)}`, { silent: true }));
  return out.error ? out : { updates: out.data?.updates || [] };
}

/** Phase 2.0 — persisted in-app notifications (poll) → `{ notifications, unread }`. */
export async function fetchMyNotifications(limit = 30) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(await apiRequest(`/api/network/v1/my-notifications?limit=${encodeURIComponent(limit)}`, { silent: true }));
  return out.error ? out : { notifications: out.data?.notifications || [], unread: Number(out.data?.unread) || 0 };
}

/** Phase 2.1 — register FCM / web push token (consent required server-side). */
export async function registerPushDevice({ token, consent = true, platform = 'web' } = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const tok = String(token || '').trim();
  if (!tok) return { error: 'Push token required', code: 'PUSH_TOKEN_INVALID' };
  return normaliseNetworkResult(
    await apiRequest('/api/network/v1/my-push-devices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: tok, consent, platform }),
    })
  );
}

/** SNA-01E — global notification prefs (push + quiet hours). */
let notifPrefsInflight = null;
let notifPrefsCache = null;
let notifPrefsCacheAt = 0;
const NOTIF_PREFS_CACHE_MS = 120_000;

export async function fetchMyNotificationPreferences({ force = false } = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const now = Date.now();
  if (!force && notifPrefsCache && now - notifPrefsCacheAt < NOTIF_PREFS_CACHE_MS) {
    return notifPrefsCache;
  }
  if (!force && notifPrefsInflight) return notifPrefsInflight;

  notifPrefsInflight = (async () => {
    const out = normaliseNetworkResult(
      await apiRequest('/api/network/v1/my-notification-preferences', { silent: true })
    );
    const result = out.error ? out : { prefs: out.data?.prefs || {}, status: out.status };
    if (!out.error) {
      notifPrefsCache = result;
      notifPrefsCacheAt = Date.now();
    } else if (notifPrefsCache) return notifPrefsCache;
    return result;
  })().finally(() => {
    notifPrefsInflight = null;
  });

  return notifPrefsInflight;
}

export async function updateMyNotificationPreferences(prefs) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const patch = prefs && typeof prefs === 'object' ? prefs : {};
  const out = normaliseNetworkResult(
    await apiRequest('/api/network/v1/my-notification-preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefs: patch }),
      silent: true,
    })
  );
  return out.error ? out : { prefs: out.data?.prefs || patch };
}

/** Phase 2.0 — mark notifications read: `{ ids: string[] }` or `{ all: true }` → `{ updated, unread }`. */
export async function markNotificationsRead({ ids = [], all = false } = {}) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(
    await apiRequest('/api/network/v1/my-notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(all ? { all: true } : { ids }),
      silent: true,
    })
  );
  return out.error ? out : { updated: Number(out.data?.updated) || 0, unread: Number(out.data?.unread) || 0 };
}

/** Gate 2 — channel preferences for one organisation (`{ notifications, announcements, reminders }` booleans). */
export async function updateOrganisationPreferences(snId, prefs) {
  const id = String(snId || '').trim();
  if (!id) return { error: 'This business has no Sarah Network ID yet', code: 'SNID_REQUIRED' };
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(
    await apiRequest(`/api/network/v1/my-organisations/${encodeURIComponent(id)}/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefs }),
    })
  );
  return out.error ? out : { prefs: out.data?.prefs };
}

/** SN-02 — individual network profile (person entity + visibility defaults). */
export async function fetchPersonNetworkProfile() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(await apiRequest('/api/network/v1/me/person-profile', { silent: true }));
  return out.error ? out : { profile: out.data?.profile || null };
}

export async function patchPersonNetworkProfile(patch) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(
    await apiRequest('/api/network/v1/me/person-profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch && typeof patch === 'object' ? patch : {}),
    })
  );
  return out.error ? out : { profile: out.data?.profile || null };
}

export async function claimPersonNetworkHandle(handle) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(
    await apiRequest('/api/network/v1/me/handle', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: String(handle || '').trim() }),
    })
  );
  return out.error ? out : { handle: out.data?.handle, profile: out.data?.profile || null };
}

export async function fetchAccountNetworkProfiles() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(await apiRequest('/api/network/v1/me/profiles', { silent: true }));
  return out.error ? out : { profiles: out.data?.profiles || [] };
}

export async function fetchPublicPersonByHandle(handle) {
  const h = String(handle || '').trim().replace(/^@+/, '');
  if (!h) return { error: 'Handle required', code: 'HANDLE_INVALID' };
  const out = normaliseNetworkResult(
    await apiRequest(`/api/network/v1/people/${encodeURIComponent(h)}`, { silent: true })
  );
  return out.error ? out : { person: out.data?.person || null };
}

export async function fetchNetworkDelegations() {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(await apiRequest('/api/network/v1/me/delegations', { silent: true }));
  return out.error ? out : { granted: out.data?.granted || [], received: out.data?.received || [] };
}

export async function createNetworkDelegation(payload) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const out = normaliseNetworkResult(
    await apiRequest('/api/network/v1/me/delegations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload && typeof payload === 'object' ? payload : {}),
    })
  );
  return out.error ? out : { delegation: out.data?.delegation || null };
}

export async function revokeNetworkDelegation(delegationId) {
  const blocked = await requireSignedInConsumer();
  if (blocked) return blocked;
  const id = String(delegationId || '').trim();
  if (!id) return { error: 'Delegation id required', code: 'DELEGATION_ID_REQUIRED' };
  const out = normaliseNetworkResult(
    await apiRequest(`/api/network/v1/me/delegations/${encodeURIComponent(id)}`, { method: 'DELETE' })
  );
  return out.error ? out : { delegation: out.data?.delegation || null };
}

/** Unsubscribe (back to following) and revoke the standing consent grant. */
export async function unsubscribeFromEntity(snId, grantId = null) {
  const out = await setEntityRelationship(snId, 'unsubscribe');
  if (!out.error && grantId) {
    await apiRequest(`/api/sarah-network/grants/${encodeURIComponent(grantId)}/revoke`, { method: 'POST', silent: true });
  }
  return out;
}

export async function fetchCompanyMessages(companyId) {
  const id = resolveLiveCompanySarahId(companyId);
  if (!id) return { error: 'Company id required' };
  if (!signedInUser) return { error: 'Sign in to chat with Company Sarah', code: 'AUTH_REQUIRED' };
  try {
    await ensureConsumerProfile();
  } catch (err) {
    return { error: err.message || 'Could not set up your Sarah profile', code: 'CONSUMER_PROFILE_REQUIRED' };
  }
  return apiRequest(`/api/user-conversations/${encodeURIComponent(id)}/messages`);
}

export async function fetchPersonMessages(conversationId) {
  return apiRequest(`/api/person-conversations/${encodeURIComponent(conversationId)}/messages`);
}

export async function sendPersonMessage(conversationId, message) {
  return apiRequest(`/api/person-conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });
}

export async function fetchGroupMessages(groupId) {
  return apiRequest(`/api/group-conversations/${encodeURIComponent(groupId)}/messages`);
}

export async function sendGroupMessage(groupId, message) {
  return apiRequest(`/api/group-conversations/${encodeURIComponent(groupId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });
}

export async function fetchNetworkMessages(conversationId, since = null) {
  const qs = since ? `?since=${encodeURIComponent(since)}` : '';
  return apiRequest(`/api/network-conversations/${encodeURIComponent(conversationId)}/messages${qs}`);
}

export async function searchChatThreads(query) {
  const qs = query ? `?q=${encodeURIComponent(query)}` : '';
  return apiRequest(`/api/chat/search${qs}`);
}

export async function patchChatPreferences(conversationId, patch) {
  return apiRequest(`/api/chat/conversations/${encodeURIComponent(conversationId)}/preferences`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch || {}),
  });
}

export async function requestHumanHandover(companyId) {
  return apiRequest(`/api/user-conversations/${encodeURIComponent(companyId)}/request-human`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
}

export function resolveLiveCompanySarahId(companyId) {
  const id = String(companyId || '').trim();
  if (!id) return id;
  if (id === 'central-motors' || id === 'central_motors') return 'central-motors-rtb';
  return id;
}

export async function sendCompanyMessage(companyId, payload) {
  const body = typeof payload === 'string' ? { message: payload } : payload || {};
  const text = String(body.message || '').trim();
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  if (!text && !attachments.length) return { error: 'Message is empty' };
  const id = resolveLiveCompanySarahId(companyId);
  if (!id) return { error: 'Company id required' };
  if (!signedInUser) return { error: 'Sign in to chat with Company Sarah', code: 'AUTH_REQUIRED' };
  try {
    await ensureConsumerProfile();
  } catch (err) {
    return { error: err.message || 'Could not set up your Sarah profile', code: 'CONSUMER_PROFILE_REQUIRED' };
  }
  return apiRequest(`/api/user-conversations/${encodeURIComponent(id)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: text, attachments }),
    timeoutMs: 120000,
  });
}

function normalizeClientChatUploadMime(file) {
  const raw = String(file?.type || '').trim().toLowerCase();
  let base = raw.split(';')[0].trim();
  const name = String(file?.name || '').toLowerCase();
  if (!base || base === 'application/octet-stream') {
    if (name.endsWith('.webm')) base = 'audio/webm';
    else if (name.endsWith('.m4a') || name.endsWith('.mp4')) base = 'audio/mp4';
    else if (name.endsWith('.ogg')) base = 'audio/ogg';
    else if (name.includes('voice')) base = 'audio/webm';
    else if (raw.includes('audio')) base = raw.split(';')[0];
  }
  return base || 'audio/webm';
}

export async function createChatMediaUpload(meta) {
  return apiRequest('/api/chat/media/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(meta || {}),
    timeoutMs: 60_000,
  });
}

export async function uploadChatMedia(file, { timeoutMs = 120000 } = {}) {
  if (!file) return { error: 'No file' };
  const size = Number(file.size) || 0;
  if (size < 48) {
    return { error: 'Voice note is empty — try recording again.', code: 'EMPTY_AUDIO' };
  }
  const mimeType = normalizeClientChatUploadMime(file);
  const session = await waitForLiveSession(8000);
  if (!session.ok) return session;
  const init = await createChatMediaUpload({
    mimeType,
    byteLength: file.size,
    fileName: file.name,
  });
  if (init.error) return init;
  const upload = init.data?.upload ?? init.data?.data?.upload;
  if (!upload?.uploadUrl) return { error: 'Upload could not start' };
  const uploadUrl = sameOriginApiUrl(upload.uploadUrl);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller
    ? window.setTimeout(() => controller.abort(), timeoutMs)
    : null;
  try {
  const putOpts = await withAuthHeaders({
    method: 'PUT',
    headers: { 'Content-Type': mimeType },
    body: file,
    signal: controller?.signal,
  });
  const putRes = await fetch(uploadUrl, putOpts);
  const putData = await putRes.json().catch(() => ({}));
  if (!putRes.ok) {
    const { message, code } = normalizeApiErrorBody(putData, putRes.status);
    return { error: message, code, status: putRes.status };
  }
  return { attachment: putData.attachment || putData.data?.attachment };
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { error: 'Upload timed out — check connection and try a smaller photo.', code: 'UPLOAD_TIMEOUT' };
    }
  throw err;
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

const authListeners = new Set();

export function onAuthChange(fn) {
  authListeners.add(fn);
  if (authReady) fn(signedInUser, consumerProfile);
  return () => authListeners.delete(fn);
}

function notifyAuth() {
  authListeners.forEach((fn) => {
    try {
      fn(signedInUser, consumerProfile);
    } catch (e) {
      console.warn('[SarahLive] auth listener', e);
    }
  });
}

function mountPublicApi() {
  window.SarahLive = {
    ready: true,
    isLiveEnabled,
    isSignedIn,
    isAuthReady,
    hasLiveSession,
    waitForLiveSession,
    ensureFreshAuthToken,
    isAuthRefreshBackoffActive,
    getConsumerProfile,
    getSignedInEmail,
    getAuthUid: () => signedInUser?.uid || auth?.currentUser?.uid || consumerProfile?.uid || null,
    getSessionId,
    fetchActiveSession,
    fetchPersonalSessions,
    archivePersonalSarahSession,
    patchChatConversationPreferences,
    createPersonalSession,
    fetchPersonalQuota,
    invalidatePersonalQuotaCache,
    fetchPersonalUsageExport,
    submitPersonalWorkSession,
    cancelPersonalWorkSession,
    fetchPersonalWorkHome,
    patchPersonalWorkSettings,
    fetchPersonalWorkReport,
    fetchPersonalWorkDeliverables,
    fetchPersonalWorkDeliverable,
    fetchPersonalDocumentDeliverables,
    fetchPersonalDocumentPdf,
    fetchPersonalDocumentWord,
    fetchSarahCallConfig,
    startSarahCall,
    heartbeatSarahCall,
    endSarahCallSession,
    fetchSarahCallHistory,
    fetchSarahCallDetail,
    invokeSarahCallTool,
    fetchPersonalWorkApprovals,
    resolvePersonalWorkApproval,
    fetchPersonalWorkEstimate,
    createPersonalReminder,
    fetchPersonalReminders,
    fetchPersonalSarahTasks,
    createPersonalSarahTask,
    fetchLearnerProfile,
    fetchEducationMarketOptions,
    saveLearnerProfile,
    fetchLearningSessions,
    fetchLearningSession,
    createLearningSession,
    sendLearningSessionMessage,
    submitLearningAttempt,
    fetchLearningProgress,
    searchEducationNodes,
    updatePersonalSarahTask,
    fetchPersonalSarahTaskWorkspace,
    searchPersonalTaskOrganisations,
    regeneratePersonalSarahTaskIntelligence,
    fetchTaskPersonalisation,
    savePersonalTaskTemplate,
    createPersonalTaskFromTemplate,
    createPersonalTaskFromRoutine,
    sendPersonalSarahTaskMessage,
    pollDuePersonalReminders,
    pollSarahNewsDelivery,
    checkPersonalReminderGeofence,
    fetchSarahHomeCards,
    fetchSarahNewsProfile,
    saveSarahNewsProfile,
    fetchSarahNewsEdition,
    fetchSarahNewsAds,
    fetchSarahNewsStory,
    upsertPersonalKnowledgeSection,
    fetchPersonalKnowledgeSections,
    createPersonalKnowledgeDocumentUpload,
    uploadPersonalKnowledgeDocument,
    fetchPersonalKnowledgeDocuments,
    deletePersonalKnowledgeDocument,
    fetchPersonalKnowledgeDocument,
    fetchPersonalKnowledgeDocumentProcessing,
    retryPersonalKnowledgeDocumentProcessing,
    searchPersonalKnowledge,
    fetchPersonalKnowledgeMemories,
    upsertPersonalKnowledgeMemory,
    deletePersonalKnowledgeMemory,
    fetchPersonalKnowledgeShareCatalog,
    fetchPersonalKnowledgeShares,
    createPersonalKnowledgeShare,
    revokePersonalKnowledgeShare,
    patchPersonalKnowledgeSection,
    patchPersonalKnowledgeDocument,
    saveSarahHomePrefsLocal,
    readSarahHomePrefs,
    fetchRevenuePublicConfig,
    fetchMySubscription,
    checkoutConsumerPlan,
    verifyConsumerCheckout,
    fetchPersonalSession,
    fetchPersonalVoiceConfig,
    speakPersonalSarahText,
    fetchVoxLexicon,
    fetchVoxPronunciationPrefs,
    saveVoxPronunciationOverride,
    previewVoxSpeechText,
    transcribePersonalSarahAudioFile,
    sendPersonalMessage,
    checkApiHealth,
    isSarahVoiceNetworkPaused,
    getConnectionState,
    onConnectionChange,
    signIn,
    signUp,
    patchConsumerProfile,
    detectConsumerCountry,
    getConsumerMarketCountryCode,
    fetchPublicConsumerProfile,
    searchConsumers,
    fetchConsumerFollowing,
    followConsumer,
    unfollowConsumer,
    toggleFollowConsumer,
    uploadProfilePhoto,
    uploadProfileCover,
    refreshConsumerProfile,
    ensureConsumerReady,
    formatSarahApiError,
    createConsumerStatusPost,
    updateConsumerStatusPost,
    deleteConsumerStatusPost,
    fetchStatusFeedComments,
    createStatusFeedComment,
    uploadChatMedia,
    signOut: signOutUser,
    onAuthChange,
    resolveApiBase,
    fetchChatConversations,
    fetchDiscoverCompanies,
    fetchDiscoverCompany,
    fetchTenantReviews,
    submitTenantReview,
    likeTenantReview,
    replyToTenantReview,
    likeTenantReviewReply,
    fetchCompanyGalleryPosts,
    likeGalleryPost,
    fetchGalleryComments,
    addGalleryComment,
    fetchStatusFeed,
    fetchMyConsumerStatusPosts,
    reactToStatusFeedPost,
    recordDiscoverProfileView,
    recordDiscoverLead,
    fetchConnections,
    fetchMyOrganisations,
    fetchMyUpdates,
    fetchMyNotifications,
    fetchMyNotificationPreferences,
    updateMyNotificationPreferences,
    markNotificationsRead,
    registerPushDevice,
    updateOrganisationPreferences,
    fetchPersonNetworkProfile,
    patchPersonNetworkProfile,
    claimPersonNetworkHandle,
    fetchAccountNetworkProfiles,
    fetchPublicPersonByHandle,
    fetchNetworkDelegations,
    createNetworkDelegation,
    revokeNetworkDelegation,
    setEntityRelationship,
    subscribeToEntity,
    unsubscribeFromEntity,
    fetchCompanyMessages,
    resolveLiveCompanySarahId,
    sendCompanyMessage,
    fetchPersonMessages,
    sendPersonMessage,
    fetchGroupMessages,
    sendGroupMessage,
    fetchNetworkMessages,
    searchChatThreads,
    patchChatPreferences,
    requestHumanHandover,
    createChatMediaUpload,
    uploadChatMedia,
  };
}

function signalSarahLiveBoot(kind) {
  if (window.__sarahLiveBootSignaled) return;
  window.__sarahLiveBootSignaled = true;
  window.dispatchEvent(new CustomEvent(kind));
}

const liveBootWatchdog = window.setTimeout(() => {
  if (!window.__sarahLiveBootSignaled) signalSarahLiveBoot('sarah-live-skipped');
}, 4000);

async function start() {
  if (!isLiveEnabled()) {
    window.clearTimeout(liveBootWatchdog);
    signalSarahLiveBoot('sarah-live-skipped');
    return;
  }

  const app = initializeApp(firebaseConfig());
  auth = getAuth(app);
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch (persistErr) {
    console.warn('[SarahLive] auth persistence', persistErr?.message || persistErr);
  }
  mountPublicApi();
  window.clearTimeout(liveBootWatchdog);
  signalSarahLiveBoot('sarah-live-ready');

  onAuthStateChanged(auth, async (user) => {
    const prevUid = signedInUser?.uid || '';
    const nextUid = user?.uid || '';
    const sameSignedInUser = Boolean(user && prevUid && prevUid === nextUid);
    signedInUser = user;
    if (!user) {
      consumerProfile = null;
      consumerProfileFetchedAt = 0;
      setConnectionState('auth_required');
    } else if (!sameSignedInUser) {
      consumerProfile = null;
      consumerProfileFetchedAt = 0;
      try {
        const email = user.email || '';
        const fromName = String(user.displayName || '').trim();
        const guess = fromName || email.split('@')[0]?.replace(/[._-]+/g, ' ')?.trim() || 'Member';
        const parts = guess.split(/\s+/).filter(Boolean);
        await ensureConsumerProfile({
          email,
          firstName: parts[0] || 'Member',
          lastName: parts.slice(1).join(' ') || 'Member',
          preferredName: parts[0] || 'Member',
          popiaConsentVersion: POPIA_CONSENT_VERSION,
        });
      } catch (err) {
        console.warn('[SarahLive] profile', err.message);
      }
    }
    authReady = true;
    notifyAuth();
    void checkApiHealth();
  });

  void checkApiHealth();
  await auth.authStateReady();
  signedInUser = auth.currentUser;
}

start().catch((err) => {
  console.warn('[SarahLive] failed to start', err);
  window.clearTimeout(liveBootWatchdog);
  signalSarahLiveBoot('sarah-live-skipped');
});
