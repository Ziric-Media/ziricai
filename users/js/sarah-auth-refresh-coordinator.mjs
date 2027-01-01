/**
 * AUTH-01 — singleflight forced Firebase ID-token refresh + quota backoff.
 * Browser-only state; testable via exported helpers and runSingleflightForcedRefresh.
 */

const DEFAULT_QUOTA_BACKOFF_MS = 90_000;

let inflightRefresh = null;
let quotaBackoffUntil = 0;

export function isQuotaExceededError(errOrMessage) {
  const msg = String(
    typeof errOrMessage === 'object' ? errOrMessage?.message || errOrMessage?.code || '' : errOrMessage || ''
  ).toUpperCase();
  return (
    msg.includes('QUOTA_EXCEEDED') ||
    msg.includes('QUOTA EXCEEDED') ||
    msg.includes('QUOTA-EXCEEDED') ||
    msg.includes('AUTH/QUOTA')
  );
}

export function isAuthRefreshBackoffActive(nowMs = Date.now()) {
  return nowMs < quotaBackoffUntil;
}

export function getAuthRefreshBackoffUntil() {
  return quotaBackoffUntil;
}

export function authQuotaBackoffRemainingMs(nowMs = Date.now()) {
  return Math.max(0, quotaBackoffUntil - nowMs);
}

const BACKOFF_ERROR = {
  error: 'Authentication temporarily unavailable. Try again in a moment.',
  code: 'AUTH_QUOTA_BACKOFF',
};

/**
 * @param {() => Promise<{ ok?: boolean, error?: string, code?: string }>} refreshFn
 * @param {{ nowMs?: number, backoffMs?: number }} [opts]
 */
export async function runSingleflightForcedRefresh(refreshFn, opts = {}) {
  const nowMs = opts.nowMs ?? Date.now();
  const backoffMs = opts.backoffMs ?? DEFAULT_QUOTA_BACKOFF_MS;

  if (isAuthRefreshBackoffActive(nowMs)) {
    return { ...BACKOFF_ERROR };
  }

  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    try {
      const result = await refreshFn();
      if (result?.error && isQuotaExceededError(result.error)) {
        quotaBackoffUntil = nowMs + backoffMs;
      }
      return result;
    } catch (err) {
      const out = {
        error: err?.message || 'Could not refresh sign-in',
        code: 'AUTH_TOKEN_FAILED',
      };
      if (isQuotaExceededError(err)) {
        quotaBackoffUntil = nowMs + backoffMs;
      }
      return out;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

/** @internal tests only */
export function __resetAuthRefreshCoordinatorForTests() {
  inflightRefresh = null;
  quotaBackoffUntil = 0;
}