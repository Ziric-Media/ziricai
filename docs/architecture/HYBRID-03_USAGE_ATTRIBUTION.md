# HYBRID-03 — Usage attribution & model routing acceptance (local)

**Date:** 2026-12-17  
**Mode:** Local implementation + tests — **no production deploy**  
**Prerequisite:** HYBRID-02 (gaps identified)

## Problem (from HYBRID-02)

| Gap | Impact |
|-----|--------|
| `intelligenceTier` persisted but not in `sanitizeTurnUsageForClient` | Spencer cannot verify tier in chat response |
| No `capabilityModule` on usage turns | Cannot attribute OpenAI cost to Sarah surface |
| No per-call breakdown | Hard to reconcile `modelCalls` > 1 with OpenAI dashboard |
| No USD estimate on turn (ZAR credits only) | Harder to compare with OpenAI billing |
| Learning chat bypasses `runWithPersonalSarahTurnUsage` | Learning turns not metered like Personal chat |

## Smallest required fixes (this change set)

1. **`personalSarahTurnUsage.js`**
   - Add `capabilityModule`, `modelCallDetails[]`, `estimatedProviderCostUsd`.
   - Enrich `recordModelCall` to append each completion round.
   - Compute USD via `estimateChatCostUsd` in `toRecord`.
   - Export new fields in `sanitizeTurnUsageForClient`.

2. **`personalSarahOrchestrator.js`**
   - Set `capabilityModule` on collector (`personal_sarah` | `sarah_learning` | `sarah_work`).

3. **`personalSarahRoutes.js`**
   - Include `intelligenceTier`, `capabilityModule` in `usageTurnSummary` for audit logs.

4. **`personalSarahLearningHandlers.js`**
   - Wrap learning chat in `runWithPersonalSarahTurnUsage` + `completePersonalSarahTurnUsage` (parity with main chat).

5. **Tests** — `test/hybrid-03-usage-attribution.test.mjs`

**Explicitly out of scope (HYBRID-03):** Company Sarah portal metering, Sarah Call Realtime line items, News edition batch attribution, production deploy.

**Sarah Voice:** No changes to `personalSarahVoiceService.js` or turn-based voice routes.

## Deployment reconciliation (cb2ea7df vs 0947fb7)

| Artifact | What we know | How to verify |
|----------|----------------|---------------|
| **GitHub** | Branch `recovery/sarah-tasks-integration`; HYBRID `3783d11`, spiritual `0947fb7`, sync `74e040a` | `git log origin/recovery/sarah-tasks-integration -5` |
| **Railway CLI upload** | `railway up` uploads **local working tree**, not necessarily latest pushed commit if uncommitted files differ | Railway dashboard → deployment → source/commit (if shown) |
| **Active deployment** | `cb2ea7df` SUCCESS ~2026-12-17 15:00 UTC+2 (after `0947fb7` push) | `npx @railway/cli status` |
| **Inference** | If upload ran **after** `git push 0947fb7` on a **clean** tree matching HEAD, image **likely** includes spiritual + HYBRID | **LIKELY**, not proven without dashboard metadata |
| **Netlify** | Deploy `6b23ce15…`; `index.html` references `app.js?v=74e040ad037b-49f59519` | Netlify deploy log + curl `index.html` |

**Rule:** Never treat deploy SUCCESS as commit equivalence without dashboard or image digest proof.

## Implementation status (local, 2026-12-17)

| Item | Status |
|------|--------|
| `personalSarahTurnUsage.js` — `modelCallDetails`, `estimatedProviderCostUsd` (multi-model sum), client sanitize | Done |
| `personalSarahOrchestrator.js` — `capabilityModule` + per-round `recordModelCall` | Done |
| `personalSarahRoutes.js` — audit `usageTurnSummary` fields | Done |
| `personalSarahLearningHandlers.js` — `runWithPersonalSarahTurnUsage` parity | Done |
| `chatAttachmentUnderstanding.js` — vision completion in active turn collector | Done |
| `personalSarahPsiTools.js` — document draft completion in collector | Done |
| `personalSarahVoiceService.js` | **Untouched** |
| Production deploy | **Not done** (per programme) |

## Acceptance tests (local)

```bash
node --test test/hybrid-03-usage-attribution.test.mjs test/hybrid-model-router.test.mjs
```

**Latest local run:** 12/12 pass (HYBRID-03 + hybrid router suite).

Production acceptance (Spencer, after future authorized deploy):

1. Chat → `usageTurn.intelligenceTier`, `capabilityModule`, `model`, `modelCalls`, `modelCallDetails`, `estimatedProviderCostUsd`.
2. OpenAI dashboard same window — completion count ≈ `modelCalls` (plus attachment vision if any).

## Open gates (unchanged)

- Sarah Call authenticated negotiate  
- Netlify SW device test  
- Company tenant isolation E2E  
- Dec 14–15 usage reconciliation  