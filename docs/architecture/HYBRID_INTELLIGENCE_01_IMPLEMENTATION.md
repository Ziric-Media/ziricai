# HYBRID-01 — Hybrid intelligence & Sarah Live connection (local)

**Date:** 2026-12-17  
**Branch:** `recovery/sarah-tasks-integration`  
**Production deploy:** Not authorised (this document only).

## 1. Current architecture assessment

| Layer | Before HYBRID-01 | After HYBRID-01 |
|-------|------------------|-----------------|
| Personal Sarah | `personalSarahModelPolicy` + `resolveTurnModelId` (COST-04) | Same entry points; `resolveTurnModelId` delegates to `hybridModelRouter` |
| Company / portal Sarah | `OPENAI_MODEL` \|\| `gpt-4o-mini` hardcoded in `sarahOrchestrator.js` | `resolveCompanySarahModelRoute()` per turn |
| WhatsApp / shared | `openai.js` hardcoded mini | `defaultChatModelId()` via hybrid router |
| Sarah News LLM | Per-story mini, 12× parallel, no rewrite dedupe | Economy tier by default + **fingerprint rewrite cache** |
| Sarah Call Realtime | Custom model list incl. unverified `gpt-realtime-2.1` | `getRealtimeModelCandidates()` — env primary + **verified** OpenAI Realtime IDs |
| Turn-based Sarah Voice (Listen / Whisper) | Unchanged | **Unchanged** (PSI voice services not modified) |

## 2. COST-01 … COST-06 integration

| Programme | Preserved? | HYBRID-01 touch |
|-----------|------------|-----------------|
| COST-01 turn usage | Yes | `intelligenceTier` added to turn summary |
| COST-02 research budget / depth | Yes | Router reads `researchDepth` from classifier |
| COST-03 context optimizer | Yes | No change |
| COST-04 economy simple premium turns | Yes | Implemented inside `resolveHybridModelRoute` |
| COST-05 credit estimates / daily release | Yes | No change |
| COST-06 (accept/UAT) | Yes | Existing tests still pass |

No second router: `personalSarahModelRouting.js` remains the Personal Sarah public API.

## 3. Verified OpenAI model & pricing table (2026-12-17)

Sources: [gpt-4o-mini](https://developers.openai.com/api/docs/models/gpt-4o-mini), [gpt-4o](https://developers.openai.com/api/docs/models/gpt-4o), OpenAI `llms-models-pricing.txt`.

| API model ID | Tier use | Input $/1M | Cached input $/1M | Output $/1M | Context |
|--------------|----------|------------|-------------------|-------------|---------|
| `gpt-4o-mini` | Economy / everyday default | 0.15 | 0.075 | 0.60 | 128k |
| `gpt-4o` | Advanced (premium complex) | 2.50 | 1.25 | 10.00 | 128k |
| `gpt-4.1-mini` | Optional everyday upgrade (env) | 0.40 | 0.10 | 1.60 | ~1M |
| `gpt-4o-realtime-preview-2024-12-17` | Sarah Call (verified) | 5.00 | 2.50 | 20.00 | Realtime |
| `gpt-4o-mini-realtime-preview-2024-12-17` | Sarah Call fallback | 0.60 | 0.30 | 2.40 | Realtime |

**Note:** `gpt-realtime-2.1` is not in OpenAI public pricing docs; configure via `SARAH_CALL_REALTIME_MODEL` only after verification. Catalogue fallbacks use documented Realtime snapshots.

Env overrides: `ZIRIC_AI_ECONOMY_MODEL`, `ZIRIC_AI_EVERYDAY_MODEL`, `ZIRIC_AI_ADVANCED_MODEL` (see `.env.example`).

## 4. Hybrid routing architecture

**Files:**

- `services/ai/hybridModelCatalog.js` — tier → model IDs, pricing helpers, Realtime candidates
- `services/ai/hybridModelRouter.js` — deterministic `resolveHybridModelRoute()`, `resolveCompanySarahModelRoute()`
- `services/ai/hybridUsageAccounting.js` — USD estimate rows by `capabilityModule`
- `services/sarah/personal/personalSarahTurnSignals.js` — COST-04 simple-turn signals (shared)

**Intelligence tiers:**

1. **economy** — classification, short summaries, News rewrite (default), premium simple greetings
2. **everyday** — default-plan chat, standard research
3. **advanced** — premium complex turns, deep research (premium), Finance complexity patterns, Sarah Work deliverables

**Rules:**

- `minIntelligenceTier` / `forceIntelligenceTier` prevent silent downgrade
- `OPENAI_MODEL` env → ops override (unchanged)
- Complex premium tasks stay on policy `modelId` (typically `gpt-4o`)

## 5. Module → model allocation

| Module | Router entry | Typical tier |
|--------|--------------|--------------|
| Personal Sarah / Learning | `resolveTurnModelId` → hybrid | everyday / economy / advanced |
| Company Sarah / Finance / Ops / HR / Admin | `resolveCompanySarahModelRoute` | everyday → advanced when finance patterns match |
| Sarah Network reception | `handleSarahChat` (company route) | same as company |
| Sarah Work | `workModelForUser(taskKind)` | advanced for draft/quality |
| Sarah News rewrite | `taskKind: news_rewrite` | economy (env `SARAH_NEWS_LLM_INTELLIGENCE_TIER`) |
| WhatsApp | `HYBRID_MODULE.WHATSAPP` | economy for trivial inbound |
| Vision captions | `vision_caption` | everyday |
| Sarah Call | Realtime catalogue (separate billing) | Realtime models |

## 6. Sarah Live integration assessment

| Item | Status |
|------|--------|
| Backend `/api/sarah-call/*` | **Connected** — `mountSarahCallRoutes` in `api/app.js` |
| WebRTC negotiate | **Connected** — `negotiateRealtimeCall` → OpenAI `/v1/realtime/calls` |
| Client `sarah-call.mjs` + `live-bridge.mjs` | **Present** in `prototype/sarah-app-ux/` |
| API key in browser | **Not exposed** — SDP exchange server-side only |
| Transcript consent | **Enforced** in `startSarahCall` (`transcriptConsent`, remembered consent) |
| Personal vs company scope | **Supported** (`scope: personal \| company`) |
| Turn-based Sarah Voice | **Unchanged** — `/api/personal-sarah/voice/*` untouched |
| Home UI gate | **Unchanged for prod** — `SARAH_CALL_HOME_UI_ENABLED` only with `?sarahCallDev=1` or `localStorage sarah_call_dev_ui=1` |

**Local test (Spencer):**

1. Railway/local API with `OPENAI_API_KEY`, `SARAH_CALL_ENABLED=true`
2. Open Sarah app with `?sarahCallDev=1`, sign in, start Call
3. Confirm negotiate returns SDP; no key in DevTools sources

## 7. Sarah News cost controls (investigation + HYBRID-01)

| Control | Detail |
|---------|--------|
| `SARAH_NEWS_LLM_REWRITE=0` | Disables LLM rewrite entirely (existing) |
| `SARAH_NEWS_LLM_REWRITE_LIMIT` | Caps parallel stories (default 12) |
| Edition cache | 15 min in-memory per uid/slot (`sarahNewsEditionCache.js`) — **still per-replica** |
| **New:** rewrite fingerprint cache | `sarahNewsLlmRewriteCache.js` — skip LLM if wire facts unchanged (24h) |
| Hybrid tier | News defaults to **economy** model |

Does not replace need for **Dec 14–15 Railway log reconciliation**.

## 8. Implementation — affected files

**New:** `services/ai/hybridModelCatalog.js`, `hybridModelRouter.js`, `hybridUsageAccounting.js`, `services/sarah/personal/personalSarahTurnSignals.js`, `services/sarah/news/sarahNewsLlmRewriteCache.js`, `test/hybrid-model-router.test.mjs`, `scripts/hybrid-intelligence-workload-cost.mjs`

**Updated:** `personalSarahModelRouting.js`, `personalSarahOrchestrator.js`, `personalSarahTurnUsage.js`, `personalSarahWorkRunner.js`, `personalSarahPsiTools.js`, `sarahOrchestrator.js`, `openai.js`, `sarahNewsLlmEditorService.js`, `sarahCallRealtimeService.js`, `chatAttachmentUnderstanding.js`, `prototype/sarah-app-ux/js/app.js` (local Call dev gate only), `.env.example`

**Not modified:** `personalSarahVoiceService.js`, turn-based voice UX, Sarah Call product UX defaults

## 9. Test results

```text
node --test test/hybrid-model-router.test.mjs test/sarah-cost-programme.test.mjs
# 17 passed, 0 failed
```

## 10. Before/after cost projection (representative workloads)

Run: `node scripts/hybrid-intelligence-workload-cost.mjs`

Sample output (local run 2026-12-17):

- Premium “Hi” → **$0.0038 → $0.0002** (4o → mini economy)
- Premium deep research → **unchanged** on `gpt-4o`
- News 12× rewrite compile → **~$0.0117**; **$0** if all fingerprints cached
- Naive total vs hybrid total varies by workload mix; finance routing now uses advanced when warranted (higher $ but correct intelligence)

**Voice costs** must be tracked separately (Realtime vs Whisper vs TTS).

## 11. Risks & production-readiness checklist

| Risk | Mitigation |
|------|------------|
| Dec 14–15 spike unexplained | **Investigation open** — correlate Railway logs + OpenAI export |
| In-memory News edition cache on multi-instance Railway | Durable cache / single-flight compile (future) |
| In-memory rate limits | Already documented in audit |
| Unverified Realtime model string in env | Use catalogue defaults; verify in OpenAI dashboard |
| `users/` deploy mirror | Run `npm run prepare:users` before Netlify when ready |

**Production gate:**

- [ ] Spencer approves deploy
- [ ] Railway env for hybrid tiers reviewed
- [ ] Sarah Call UX sign-off for home entry (not `sarahCallDev`)
- [ ] Log correlation closed for Dec 14–15
- [ ] Spend alerts / budgets on OpenAI project

## 12. Anti-spike architecture (target state)

HYBRID-01 adds **routing + News rewrite dedupe**; full repeat prevention still needs:

- Per-module OpenAI request counters in logs (`capabilityModule`, `turnId`, `callId`)
- Global duplicate compile lock for News
- Per-UID daily OpenAI budget alerts (ops)