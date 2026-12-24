# HYBRID-04 — Controlled production rollout & acceptance (preparation)

**Date:** 2026-12-17  
**Mode:** Read-only preparation — **no deploy, commit, or push performed**  
**Parent:** HYBRID-03 local engineering **APPROVED** (not production acceptance)

## Executive summary

HYBRID-03 attribution is **ready for a controlled Railway-only rollout** after Spencer approves a **scoped commit** and deployment source verification. **No Netlify / Sarah app deploy is required** for HYBRID-03 (API-only).

**Attachment attribution:** `enrichMessageWithAttachments` runs **inside** `runWithPersonalSarahTurnUsage` on Personal chat and Learning chat (vision captions attributed on the turn).

---

## 1. Code & diff review (HYBRID-03 scope)

### Files in change set (uncommitted on `recovery/sarah-tasks-integration`)

| File | Δ (approx) | Role |
|------|------------|------|
| `services/sarah/personal/personalSarahTurnUsage.js` | +50 | `capabilityModule`, `modelCallDetails`, USD estimate, client sanitize |
| `services/sarah/personal/personalSarahOrchestrator.js` | +10 | Module + per-round `recordModelCall` |
| `services/api/personalSarahRoutes.js` | +5 | Audit `usageTurnSummary` fields |
| `services/api/personalSarahLearningHandlers.js` | +65 | Turn usage wrapper + `usageTurn` on response |
| `services/users/chatAttachmentUnderstanding.js` | +12 | Record vision call when collector active |
| `services/sarah/personal/psi/personalSarahPsiTools.js` | +7 | Document-draft completion on collector |
| `test/hybrid-03-usage-attribution.test.mjs` | new | 3 tests |
| `docs/architecture/HYBRID-03_USAGE_ATTRIBUTION.md` | new | Design + deployment reconciliation |

**Total:** ~135 insertions, 14 deletions across **6 production modules** (excluding docs/tests).

### Unrelated working tree

Large unrelated modifications remain (marketing, admin, app portal, etc.). **Do not deploy from current dirty tree.** HYBRID-04 deploy must use either:

- A **dedicated commit** containing only the rows above (+ HYBRID-03/04 docs), or  
- `railway up` from a **clean worktree** at that commit.

### Sarah Voice

`services/sarah/personal/psi/personalSarahVoiceService.js` — **no diff** vs `HEAD` (`0947fb7`). Voice route tests pass.

### Sarah Call

No HYBRID-03 edits under `services/sarah/call/` or Call route product flags. Realtime negotiate test unchanged.

---

## 2. Test matrix (executed 2026-12-17)

| Suite | Result |
|-------|--------|
| `test/hybrid-03-usage-attribution.test.mjs` | 3/3 pass |
| `test/hybrid-model-router.test.mjs` | 9/9 pass |
| `npm run test:cost-01` (SARAH-COST programme) | 20/20 pass |
| `test/personal-sarah-voice-routes.test.mjs` | pass |
| `test/personal-sarah-spiritual-counsel.test.mjs` | 2/2 pass |

**Combined HYBRID + COST regression:** 32 tests, 0 failures.

---

## 3. Pricing verification

Source: `services/ai/hybridModelCatalog.js` — `VERIFIED_CHAT_MODEL_PRICING` (snapshot **2026-12-17**).

| Model | Input $/1M | Cached input $/1M | Output $/1M |
|-------|------------|-------------------|-------------|
| gpt-4o-mini | 0.15 | 0.075 | 0.60 |
| gpt-4o | 2.50 | 1.25 | 10.00 |
| gpt-4.1-mini | 0.40 | 0.10 | 1.60 |

`estimateChatCostUsd` formula:

- Billable input = `inputTokens - cachedInputTokens`
- Cost = billable input × input rate + cached × cached rate + output × output rate  
- Unknown model IDs → `null` USD (credits/ZAR path still applies)

Sanity check (same as unit test): 10k in + 2k out on `gpt-4o-mini` → **~$0.0027**.

**Limitation:** Per-call USD rollup in `modelCallDetails` does not apply cached-input discount per sub-call (orchestrator path still uses aggregate `cachedInputTokens` only on fallback path).

---

## 4. Attribution coverage

| Surface | `capabilityModule` | Model calls recorded | Notes |
|---------|-------------------|----------------------|-------|
| Personal Sarah chat | `personal_sarah` | Orchestrator rounds + PSI tools in turn | ✓ |
| Learning chat | `sarah_learning` | Same orchestrator path + persisted turn | ✓ |
| Work **chat** session | `sarah_work` | Orchestrator when `session.mode === "work"` | ✓ |
| Sarah Work **runner steps** | — | Not in HYBRID-03 | Separate background steps; still shadow-metered elsewhere |
| PSI document draft (tool) | `personal_sarah` on call row | ✓ | In active turn only |
| Image attachment vision | `personal_sarah` | ✓ | Enrich inside turn on main + learning routes |
| Sarah Voice (Whisper/TTS) | — | Out of HYBRID-03 scope | Unchanged |
| Sarah Call Realtime | — | Out of HYBRID-03 scope | Unchanged |
| Company Sarah | — | Out of HYBRID-03 scope | Portal metering separate |

---

## 5. Usage API — client-visible fields

`POST /api/personal-sarah/chat` and Learning chat include `usageTurn` from `sanitizeTurnUsageForClient`.

`GET /api/personal-sarah/usage/turns/:turnId` returns the same sanitizer on persisted store rows.

**HYBRID-03 fields now exposed to clients (no `uid`):**

- `intelligenceTier`
- `capabilityModule`
- `model`, `modelTier`, `modelCalls`
- `modelCallDetails[]` (capped at 24)
- `inputTokens`, `outputTokens`, `cachedInputTokens`, `reasoningTokens`
- `estimatedProviderCostUsd`, `estimatedProviderCostZar`
- `modelRouting`, `researchDepth`, credits fields (unchanged)

Persistence: `usageTurns` subcollection under Personal Sarah uid (`PERSONAL_SARAH_COLLECTIONS.USAGE_TURNS`). **Additive fields only** — old documents remain valid; new turns gain extra properties.

**Indexes:** None new required (lookup by turn id path; list uses existing uid scope).

**Backwards compatibility:** Older clients ignore new JSON keys. Older stored turns lack new fields → sanitizer returns `null`/empty arrays where absent.

---

## 6. Deployment manifest (when approved)

### Target services

| Service | Action |
|---------|--------|
| **Railway** (`ziricai-production` API) | **Deploy required** — all HYBRID-03 logic is server-side |
| **Netlify** (`users/` Sarah app) | **Not required** for HYBRID-03 |
| **Firebase** | No rules/migration deploy |
| **Paystack / secrets** | No rotation |

### Intended git baseline

| Ref | Contents |
|-----|----------|
| Current `HEAD` | `0947fb7` — spiritual counsel (+ prior HYBRID-01 on branch) |
| **New commit (proposed)** | HYBRID-03 files only — *not yet created* |

### Production verification checklist (Spencer / post-deploy)

1. Authenticated Personal Sarah chat → `usageTurn` populated.  
2. Learning session chat → `capabilityModule === "sarah_learning"`.  
3. Optional attachment message after enrich fix → vision line in `modelCallDetails`.  
4. `GET /api/personal-sarah/usage/turns/:turnId` matches chat payload.  
5. OpenAI dashboard: completion count ≈ sum of `modelCalls` for test window (± News/voice/other surfaces).  
6. **Remaining gates:** Sarah Call auth negotiate, Netlify SW device test, Company two-tenant isolation.  
7. **Dec 14–15:** Remains **open** — new turns do not explain historical spike retroactively.

### Railway source discipline

After `0947fb7`, active deploy was **`cb2ea7df`**. Next deploy must record:

- Git commit hash pushed to GitHub (if using CI), **or**  
- Railway dashboard metadata for CLI `railway up` upload + local `git rev-parse HEAD`

**Never assume SUCCESS = intended commit.**

---

## 7. Rollback instructions

1. Railway dashboard → Deployments → redeploy last known-good (**`cb2ea7df`** or documented HYBRID-01-only image).  
2. No client rollback needed (no Netlify change).  
3. Firestore: new fields on `usageTurns` are inert if API rolled back; no data migration to undo.  
4. If a bad commit was pushed: revert commit on branch and redeploy; **do not force-push** `main` without explicit approval.

---

## 8. Dec 14–15 incident (unchanged)

HYBRID-03 improves **forward** attribution. Historical explanation still requires Railway logs ↔ OpenAI usage export (Spencer). Instrumentation does not reconstruct December spike without retained logs.

---

## 9. Approval required before deployment

| # | Approver | Decision |
|---|----------|----------|
| A | **Spencer** | Approve HYBRID-03 **scoped commit** (files in §1 only) |
| B | **Spencer** | Optional: approve **attachment enrich ordering fix** before or immediately after first prod test |
| C | **Spencer** | Authorize **Railway production deploy** from clean tree at known commit |
| D | **Spencer** | Execute **HYBRID-04 live acceptance** (chat, learning, OpenAI reconcile) and sign off production acceptance |
| E | **Spencer** | Keep **Dec 14–15** investigation open; no closure on deploy alone |

**Cursor / agent:** No deploy, push, or prod config until **A + C** explicit in chat.

---

## 10. Suggested commit message (when Spencer requests backup)

```
feat(hybrid): HYBRID-03 usage attribution on Personal Sarah turns

Per-turn capabilityModule, modelCallDetails, and USD estimates; Learning chat metering parity; PSI/vision hook when turn context active.
```