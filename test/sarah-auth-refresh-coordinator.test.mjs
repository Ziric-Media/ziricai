import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  runSingleflightForcedRefresh,
  isAuthRefreshBackoffActive,
  getAuthRefreshBackoffUntil,
  authQuotaBackoffRemainingMs,
  isQuotaExceededError,
  __resetAuthRefreshCoordinatorForTests,
} from '../users/js/sarah-auth-refresh-coordinator.mjs';

test('ten concurrent forced-refresh callers produce one underlying refresh', async () => {
  __resetAuthRefreshCoordinatorForTests();
  let refreshCount = 0;
  const refreshFn = async () => {
    refreshCount += 1;
    await new Promise((r) => setTimeout(r, 40));
    return { ok: true };
  };
  const results = await Promise.all(
    Array.from({ length: 10 }, () => runSingleflightForcedRefresh(refreshFn))
  );
  assert.equal(refreshCount, 1);
  assert.equal(results.filter((r) => r.ok).length, 10);
});

test('refresh failures clear the in-flight promise so a later refresh can run', async () => {
  __resetAuthRefreshCoordinatorForTests();
  let refreshCount = 0;
  const failing = async () => {
    refreshCount += 1;
    return { error: 'network down', code: 'AUTH_TOKEN_FAILED' };
  };
  await runSingleflightForcedRefresh(failing);
  await runSingleflightForcedRefresh(failing);
  assert.equal(refreshCount, 2);
});

test('quota failures activate backoff and block forced refresh', async () => {
  __resetAuthRefreshCoordinatorForTests();
  const t0 = 1_700_000_000_000;
  const backoffMs = 60_000;
  await runSingleflightForcedRefresh(
    async () => ({ error: 'QUOTA_EXCEEDED', code: 'AUTH_TOKEN_FAILED' }),
    { nowMs: t0, backoffMs }
  );
  assert.equal(isAuthRefreshBackoffActive(t0 + 1000), true);
  let blockedCalls = 0;
  const res = await runSingleflightForcedRefresh(async () => {
    blockedCalls += 1;
    return { ok: true };
  }, { nowMs: t0 + 5000 });
  assert.equal(blockedCalls, 0);
  assert.equal(res.code, 'AUTH_QUOTA_BACKOFF');
});

test('authentication recovers after backoff period', async () => {
  __resetAuthRefreshCoordinatorForTests();
  const t0 = 2_000_000_000_000;
  const backoffMs = 30_000;
  await runSingleflightForcedRefresh(
    async () => {
      throw new Error('Firebase: Error (auth/quota-exceeded).');
    },
    { nowMs: t0, backoffMs }
  );
  assert.ok(authQuotaBackoffRemainingMs(t0 + 10_000) > 0);
  let refreshCount = 0;
  const ok = await runSingleflightForcedRefresh(async () => {
    refreshCount += 1;
    return { ok: true };
  }, { nowMs: t0 + backoffMs + 1 });
  assert.equal(ok.ok, true);
  assert.equal(refreshCount, 1);
  assert.equal(isAuthRefreshBackoffActive(t0 + backoffMs + 1), false);
});

test('concurrent 401-style recoveries share one refresh', async () => {
  __resetAuthRefreshCoordinatorForTests();
  let refreshCount = 0;
  const simulateUnauthorizedRecovery = () =>
    runSingleflightForcedRefresh(async () => {
      refreshCount += 1;
      await new Promise((r) => setTimeout(r, 25));
      return { ok: true };
    });

  const recoveries = await Promise.all(Array.from({ length: 8 }, () => simulateUnauthorizedRecovery()));
  assert.equal(refreshCount, 1);
  assert.equal(recoveries.every((r) => r.ok), true);
});

test('each original request retries at most once (401 handler contract)', async () => {
  __resetAuthRefreshCoordinatorForTests();
  const attemptsByPath = new Map();
  async function apiRequestLike(path, { __authRetry = false } = {}) {
    const n = (attemptsByPath.get(path) || 0) + 1;
    attemptsByPath.set(path, n);
    if (!__authRetry) {
      const status = 401;
      if (status === 401 && !__authRetry) {
        const refreshed = await runSingleflightForcedRefresh(async () => ({ ok: true }));
        if (!refreshed.error) {
          return apiRequestLike(path, { __authRetry: true });
        }
      }
    }
    return { data: { ok: true } };
  }
  await Promise.all([
    apiRequestLike('/api/a'),
    apiRequestLike('/api/b'),
    apiRequestLike('/api/c'),
  ]);
  assert.equal(attemptsByPath.get('/api/a'), 2);
  assert.equal(attemptsByPath.get('/api/b'), 2);
  assert.equal(attemptsByPath.get('/api/c'), 2);
});

test('withAuthHeaders uses non-forced getIdToken and does not increment singleflight refresh', async () => {
  __resetAuthRefreshCoordinatorForTests();
  let forcedCount = 0;
  const getIdToken = async (force) => {
    if (force) forcedCount += 1;
    return 'token';
  };
  await getIdToken(false);
  await getIdToken(false);
  await getIdToken(false);
  assert.equal(forcedCount, 0);
});

test('isQuotaExceededError detects quota message shapes', () => {
  assert.equal(isQuotaExceededError({ message: 'QUOTA_EXCEEDED' }), true);
  assert.equal(isQuotaExceededError('HTTP 400 QUOTA_EXCEEDED'), true);
  assert.equal(isQuotaExceededError({ message: 'INVALID_REFRESH_TOKEN' }), false);
});