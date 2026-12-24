# SARAH-COST-01 — Per-turn usage instrumentation

**Status:** Implemented locally · **not committed/deployed** (per authorisation).  
**Depends on:** [SARAH-COST-00](./SARAH-COST-00_CREDIT_CONSUMPTION_AUDIT.md)

---

## Objective

Accurate, auditable **per user-visible chat turn** metrics without changing credit pricing or deductions.

---

## What was built

### Core modules

| File | Role |
|------|------|
| `services/sarah/personal/personalSarahTurnUsage.js` | Collector, AsyncLocalStorage context, OpenAI usage parsing (incl. cached + reasoning), finalize + reconcile with `estimateSarahCredits` |
| `services/sarah/personal/personalSarahTurnUsageStore.js` | Persist `personalSarah/{uid}/usageTurns/{turnId}` (memory backend in dev/tests; Firestore when admin enabled) |

### Instrumentation hooks

| Location | Captures |
|----------|----------|
| `personalSarahOrchestrator.js` | Model calls, tool rounds, tool name + success, prefetch kind |
| `openWebSearchService.js` | Search call count, Brave/Exa flags, Exa `providerUsage` cost metadata |
| `openWebSearchService.js` `readOpenWebPage` | Page extraction count (Exa vs safe fetch) |
| `sdpChatDocumentRecovery.js` | Extra recovery model call |
| `personalSarahRoutes.js` | Turn lifecycle, credit settlement linkage, failure outcomes |

### API surface (additive)

| Endpoint | Access |
|----------|--------|
| `POST /api/personal-sarah/chat` | Response includes `usageTurn` summary + `creditsLast` unchanged |
| `GET /api/personal-sarah/usage/turns/:turnId` | Consumer auth; own uid only |
| `auditLog` `personal_sarah_chat` | Adds `usageTurnId` + token/tool/search summary (no message body) |

### Schema

`PERSONAL_SARAH_COLLECTIONS.USAGE_TURNS` → `"usageTurns"`

---

## Per-turn record shape (stored)

| Metric | Field |
|--------|--------|
| Turn id | `turnId` (`pturn_<uuid>`) |
| Model | `model`, `modelTier` |
| Model calls | `modelCalls` |
| Input / output tokens | `inputTokens`, `outputTokens` (credit path: orchestrator totals) |
| Cached / reasoning | `cachedInputTokens`, `reasoningTokens` (collector sums from API usage objects) |
| Tool rounds (API rounds with tools) | `toolRoundCount` |
| Tool invocations (billable count) | `toolRounds` + `toolInvocations{}` |
| Search / pages | `searchCalls`, `pageExtractions` |
| Prefetch | `prefetchKinds[]` |
| External providers | `externalProviderEvents[]` (provider, kind, optional Exa cost/requestId) |
| Estimated COGS | `estimatedProviderCostZar` |
| Credits | `creditsCalculated`, `creditsDeducted`, `creditArchetype` |
| Outcome | `outcome`, `errorCode`, `creditsRecorded`, `dailyChatReserved` |

**Privacy:** No user message text, queries, or API keys in usage turn docs.

---

## Credit reconciliation (local)

Credits remain **`estimateSarahCredits(result.metering)`** from orchestrator (`inputTokens`, `outputTokens`, `toolRounds`, `model`).

The usage turn stores the same calculation in `creditsCalculated` and links `creditsDeducted` to `recordShadowSarahCredits` return value.

**Example (from unit test):**

| Input | Value |
|-------|--------|
| `inputTokens` | 350,000 |
| `outputTokens` | 4,000 |
| `toolRounds` | 12 |
| `model` | gpt-4o-mini |
| **Credits** | **126** (matches `estimateSarahCredits` exactly) |

Heavy live research (~172 credits in COST-00) implies similar aggregated metering on a real turn once instrumented in production.

**Metering source:** `meteringSource: "orchestrator"` when orchestrator reported tokens; otherwise collector fallback.

---

## Tests

```bash
npm run test:cost-01   # 8/8 pass
npm run test:swi       # 23/23 pass (regression)
```

Covers: single/multi model calls, tool loops, tool errors, missing usage metadata, cached tokens parse, duplicate persist guard, error outcome without credits, heavy-turn credit reconciliation.

---

## Instrumentation discrimination check (pre–COST-02)

Can `usageTurn` **reliably** distinguish the following without inference?

| Question | Reliable today? | What we have | Gap |
|----------|-----------------|--------------|-----|
| Search during **prefetch** vs **tool** | **No** | `prefetchKinds[]` + aggregate `searchCalls`; `toolInvocations.searchOpenWeb` counts tool-only calls | Both paths call `searchOpenWeb` → same `recordPersonalSarahSearchCall()`. Cannot split `searchCalls` into prefetch vs tool without subtracting heuristics. |
| **Repeated** search (same query) | **No** | `searchCalls` increments per `searchOpenWeb` invocation | No query fingerprint, no `searchCallsUnique` / `searchCallsDuplicate` |
| Page **extracted once and reused** | **No** | `pageExtractions` count only | No URL hash, no cache hit / reuse flag; re-read same URL increments again |
| Page extracted **repeatedly** | **Partial** | `pageExtractions > 1` proves multiple extractions occurred | Cannot tell same URL twice vs different URLs without URL fingerprints |

**Inference-only (not stored):** If `prefetchKinds` contains `music_intelligence` and `searchCalls >= 10` with `toolInvocations.searchOpenWeb >= 1`, duplicate research is *likely* — not provable from fields alone.

**COST-01.1 (implemented locally):** per-search/page events with `origin`, hashes, duplicate/cache flags — see `searchCallsPrefetch`, `searchCallsTool`, `searchEvents[]`.

**Original recommendation (superseded locally):**

- Tag each `searchOpenWeb` / `readOpenWebPage` with `origin: prefetch \| tool \| internal` and optional `prefetchKind`.
- Store **normalised query hash** and **URL hash** per event (not raw text in logs).
- Emit `searchEvents[]` / `pageEvents[]` with `{ origin, hash, duplicateOfTurnCache: boolean }` capped for storage.

---

## Remaining gaps (COST-02+ / follow-up)

| Gap | Notes |
|-----|--------|
| Brave billed units | Only `braveHit` boolean per `searchOpenWeb`; no Brave API cost field |
| Wikipedia/DDG/News | Counted as one `searchCalls` increment per `searchOpenWeb`, not per sub-provider |
| Early HTTP exits | After `reserveConsumerChatTurn` but before `runWith` (quota/session 404): **no usage turn** yet |
| Firestore list API | `listPersonalSarahTurnUsage` empty on admin backend without index/query (single-get works) |
| Activity UI | Recent activity still shows credits only; no token breakdown in PWA |
| Document recovery tokens | Recorded in collector model calls but **not** merged into orchestrator `metering` return (same as COST-00) |
| Model errors mid-loop | Partial calls recorded; outcome `error` only when route catches |

---

## Changed files

- `services/database/schema.js`
- `services/sarah/personal/personalSarahTurnUsage.js` *(new)*
- `services/sarah/personal/personalSarahTurnUsageStore.js` *(new)*
- `services/sarah/personal/personalSarahOrchestrator.js`
- `services/sarah/openWeb/openWebSearchService.js`
- `services/sarah/document/sdpChatDocumentRecovery.js`
- `services/api/personalSarahRoutes.js`
- `test/sarah-cost-01-turn-usage.test.mjs` *(new)*
- `package.json` (`test:cost-01`)
- `docs/architecture/SARAH-COST-01_PER_TURN_USAGE_INSTRUMENTATION.md` *(this file)*

---

## Next programme steps (Astra sequence)

1. **Deploy COST-01** — Spencer authorises commit/push/Railway.  
2. Run one live research prompt; compare `usageTurn` in chat JSON vs activity credits.  
3. **COST-02** — dedupe prefetch vs tools.  
4. **COST-05** — reserve/settle/refund + daily soft cap enforcement + failed-turn daily chat fairness.