# SARAH-COST-ACCEPT-01 — Cost optimisation acceptance review

**Date:** 2026-12-11  
**Branch (local):** `recovery/sarah-tasks-integration`  
**Reviewer:** Cursor agent (read-only verification per Astra brief)  
**Scope:** COST-02 through COST-06 as implemented locally  
**Out of scope (honoured):** No code changes, commits, pushes, deploys, or allowance/pricing edits in this review.

---

## Executive summary

| Area | Verdict | Notes |
|------|---------|--------|
| Automated regression (COST + SWI + selected PSI/Personal Sarah) | **PASS** | 20 + 23 + 5 tests green on this machine |
| Model routing (Ultimate / premium quality) | **PARTIAL** | Deep research and non-simple turns stay premium; documented edge cases where short queries may route to economy |
| Context preservation | **PARTIAL** | Summaries + My Knowledge path unchanged in code; extra history squeeze under heavy prefetch not live-uat’d |
| Research efficiency vs answer quality | **PARTIAL** | SWI unit/integration tests PASS; no stored COST-01 `usageTurn` baseline for before/after credits |
| Credit fairness | **PARTIAL** | Quota block + orchestrator error paths improved; safety-block success and client abort gaps remain |
| Usage UI vs ledger | **PARTIAL** | Activity + thread UI wired to `usageSummary` / `usageTurn`; full ledger reconciliation needs signed-in manual pass |
| UX mirror (`sync:sarah-ux`) | **PASS** | Post-sync `users/js/app.js` ≡ `prototype/sarah-app-ux/js/app.js` (byte compare via `git diff --no-index`) |

**Recommendation to Spencer:** **Conditional acceptance** — safe to checkpoint after a short **manual UAT** pass on items marked PARTIAL/BLOCKED below. Do not treat automated tests alone as proof of answer quality or production credit savings.

---

## 1. Model routing (COST-04)

### Intended behaviour (verified in code)

- **Tier resolution:** Ultimate and Premium both use `entitlements.sarahLimits.premiumModels` → `tier: "premium"` and `gpt-4o` (or `PERSONAL_SARAH_PREMIUM_MODEL`). See `personalSarahModelPolicy.js`.
- **Economy downgrade applies only when** `tier === "premium" | "ops_override"` **and** `isSimplePersonalSarahTurn()` is true. Free/Plus stay on default mini with `routing: "default"`.
- **Deep / standard research:** `classifyResearchDepth` runs via `attachTurnResearchBudget` **before** `resolveTurnModelId`; `isSimplePersonalSarahTurn` returns false when `researchDepth` is `standard` or `deep`.
- **Work and document studio:** Sarah Work runner uses `resolvePersonalSarahModelPolicy` directly (`personalSarahWorkRunner.js`) — **no** economy routing hook. In-chat document PDF recovery uses the same orchestrator loop as chat (premium model unless classified simple).
- **Tests:** `sarah-cost-programme.test.mjs` — greeting → `economy_simple_turn`; chart question → retains `gpt-4o`.

### Findings

| ID | Finding | Status |
|----|---------|--------|
| MR-01 | Deep research (music, local service, entity, DEEP_RE keywords) retains premium model. | **PASS** |
| MR-02 | `standard` depth (e.g. long explain prompts) blocks economy routing. | **PASS** |
| MR-03 | Sarah Work steps use premium policy model; credit gate uses fixed `WORK-STEP` archetype (not message-based economy). | **PASS** |
| MR-04 | **Short non-greeting questions** on premium (`< 22` chars, no blocklisted keywords) can be classified **simple** while `researchDepth` is still `light`, e.g. `"Who won?"` → economy model. Policy may be intentional but is a **quality risk** for Ultimate. | **PARTIAL** |
| MR-05 | **ops_override** (`OPENAI_MODEL` env) follows the same economy path as premium for simple turns. | **PASS** (by design) |
| MR-06 | No automated test matrix for document-generation prompts (“draft my CV”, `produceDocumentPdf`) vs routing. | **BLOCKED** (manual UAT) |

---

## 2. Context preservation (COST-03)

### Intended behaviour (verified in code)

- **Session summary:** `buildWindowedChatHistory` injects `psiConversationSummary` into `contextAddon` on the system prompt; `refreshSessionConversationSummary` rolls after each turn (heuristic, no extra model call). See `conversationIntelligence.js` + orchestrator lines 206–218.
- **Cross-session continuity:** `buildCrossSessionContextBlock` unchanged (up to 6 recent session blurbs).
- **My Knowledge:** Digest and tool definitions (`searchMyKnowledge`, `listKnowledgeSections`, etc.) live in `personalSarahContext.js` / `personalSarahKnowledgeTools.js` — **not** removed by history caps.
- **Heavy-turn squeeze:** When `systemPrompt.length >= 22_000`, `historyTurnCapForSystemSize` reduces model-loop history to ~60% of cap (~17 turns vs default 28). Prefetch text is truncated by `capResearchPrefetchBlock` per research depth.
- **Tool slimming:** `slimPriorToolMessages` only affects older `role: tool` bodies in the **current** multi-round loop; last two tool payloads stay full.

### Findings

| ID | Finding | Status |
|----|---------|--------|
| CP-01 | PSI-02 window + summary still applied before COST-03 secondary cap. | **PASS** |
| CP-02 | `psi-02-conversation.test.mjs` — 40-turn session windows to 28; summary refresh works. | **PASS** |
| CP-03 | Double windowing (28 then ~17 on heavy prefetch) **without** live long-thread UAT. Risk that very old user decisions exist only in trimmed turns, not yet in summary. | **PARTIAL** |
| CP-04 | My Knowledge retrieval path unchanged; no COST-specific tests run in this review. | **PARTIAL** (code PASS, UAT **BLOCKED**) |

---

## 3. Research quality and efficiency (COST-02 + SWI)

### Automated evidence (this run)

| Suite | Result |
|-------|--------|
| `npm run test:cost-01` | **20/20** |
| `npm run test:swi` | **23/23** |
| `test/personal-sarah-open-web.test.mjs` | **PASS** |

SWI tests cover query expansion and provider triggers aligned to regression catalogue prompts (braiding prices, Mavetera, DJ Ollah 7, DNA Harare, ZW music/gospel charts). They do **not** assert final answer text or end-to-end OpenAI replies.

### Efficiency mechanisms (code)

- Turn evidence registry + duplicate search/page tagging (`sarah-cost-02-phase1.test.mjs`).
- Per-depth network/page/tool/model round budgets (`personalSarahResearchBudget.js`); budget exhaustion returns `budgetExhausted` from `searchOpenWeb` without additional provider calls.
- Prefetch char caps: light 8k / standard 16k / deep 24k.

### Before / after measurements

| Metric | Baseline available? | After (local) |
|--------|---------------------|---------------|
| `usageTurn` JSON for gospel chart / braiding / DNA prompts | **No** — COST-02 doc explicitly says capture baseline after COST-01 production deploy; no fixtures in repo | **BLOCKED** |
| `searchCalls` / `inputTokens` / credits on comparable prompts | Same | **BLOCKED** for quantitative comparison |

**Do not invent baselines.** Post-deploy, compare `personalSarah/{uid}/usageTurns/{turnId}` and chat `usageTurn` for the SWI-REG prompts.

### Findings

| ID | Finding | Status |
|----|---------|--------|
| RQ-01 | SWI regression **signals** (prefetch, Exa, expansions) — automated tests PASS. | **PASS** |
| RQ-02 | Answer **quality** for SWI-REG-001–006 vs Spencer benchmarks | **BLOCKED** (requires live chat UAT, not run here) |
| RQ-03 | Budget exhaustion may force synthesis from truncated prefetch — intentional cost cap; quality impact unknown without UAT. | **PARTIAL** |
| RQ-04 | Prefetch truncation marker present; does not weaken source requirements in prompts (`PSI_RESEARCH_RULES_BLOCK` still applied). | **PASS** |

---

## 4. Credit accounting (COST-05)

### Path matrix (code trace)

| Scenario | Daily turn reserve | Credits debited | Daily release | `usageTurn` persisted |
|----------|-------------------|-----------------|---------------|-------------------------|
| Credit gate fail (429, pre-reserve) | No | No | N/A | No |
| Session 404 (pre-reserve) | No | No | N/A | No |
| Daily chat quota fail | Yes then **released** | No | **Yes** | No (never entered `runWith`) |
| Chat success | Yes | Yes (`recordShadowSarahCredits`) | No | Yes |
| Orchestrator throw (500) | Was yes | No | **Yes** (`releaseConsumerChatTurn`) | Yes, `outcome: error`, `creditsRecorded: false` |
| Duplicate `usageTurn` persist | — | — | — | Second write ignored (`duplicate: true` test) |

### Findings

| ID | Finding | Status |
|----|---------|--------|
| CA-01 | Quota block releases daily counter (`personalSarahRoutes.js`). | **PASS** |
| CA-02 | Error handler releases daily counter when `dailyChatReserved`. | **PASS** |
| CA-03 | Failed turn test: search work counted, `creditsRecorded: false`. | **PASS** |
| CA-04 | **Safety block** inside orchestrator returns early **without** `metering`; chat route still calls `recordShadowSarahCredits` with sparse metering → `estimateSarahCredits` falls through to **DEMO/4-credit** default when tokens are zero. User may be charged for a blocked reply. | **PARTIAL** (fairness defect — report only, not fixed in ACCEPT-01) |
| CA-05 | **Client disconnect / aborted request** after reserve: no idempotent release hook found. | **PARTIAL** |
| CA-06 | Dynamic pre-gate (`estimatePersonalSarahChatGateCredits`) uses mini token rates even for `deep` depth — may **under-estimate** gate vs actual premium-model spend (fewer false blocks, not over-charging). | **PARTIAL** |
| CA-07 | `recordShadowSarahCredits` duplicate protection is at **usageTurn store**, not ledger idempotency by `turnId`. Double-submit same HTTP success could theoretically double-charge. | **PARTIAL** (low likelihood) |
| CA-08 | Session 404 / gate failures: no daily consume — aligns with fairness intent. | **PASS** |

---

## 5. UI verification (COST-06)

### Code inspection

- **Profile → Recent activity:** `formatSarahCreditUsageDetail(ev)` reads `ev.usageSummary` from ledger events (tokens, model calls, searches, routing label). Missing summary → empty detail line (not shown as zero).
- **Chat thread:** `pushPersonalAssistantReply(..., res.usageTurn)`; `renderThreadMessageMarkup` shows `−{credits} credits` + detail when `creditsUsed > 0`.
- **API:** Chat JSON includes `usageTurn` (sanitized) and `creditsLast` from the same successful settlement.

### Findings

| ID | Finding | Status |
|----|---------|--------|
| UI-01 | Thread credit line uses `res.creditsLast` / `usageTurn` from same response — internally consistent on send. | **PASS** (static) |
| UI-02 | Activity list after refresh vs ledger — not exercised signed-in in this review. | **BLOCKED** |
| UI-03 | Legacy ledger rows without `usageSummary` show debit only (no fabricated breakdown). | **PASS** |
| UI-04 | `researchBudget` not shown in UI (only in API sanitize) — acceptable for v1. | **PASS** |

---

## 6. Regression commands (executed)

```
npm run test:cost-01     → 20/20 PASS
npm run test:swi         → 23/23 PASS
node test/psi-01-model-policy.test.mjs → OK
node test/psi-02-conversation.test.mjs → OK
node --test test/personal-sarah-open-web.test.mjs
         test/personal-sarah-task-execution.test.mjs
         test/sdp-01-pdf-deliverable.test.mjs → 3/3 PASS
node scripts/sync-sarah-app-ux-from-users.mjs → completed
git diff --no-index users/js/app.js prototype/sarah-app-ux/js/app.js → no diff
```

---

## 7. Acceptance test matrix (Spencer / manual)

| Test | Automated coverage | Review verdict | Spencer UAT |
|------|-------------------|----------------|-------------|
| Simple conversation | Economy routing unit test | PARTIAL (MR-04 edge cases) | Send “Hi” + short follow-ups; confirm quality + `usageTurn.modelRouting` |
| Complex reasoning | Deep → premium unit test | PASS (routing) | Ultimate: coalition / analysis prompt; confirm `gpt-4o` (or configured premium) |
| Multi-source research | SWI + COST dedupe tests | PARTIAL (no credit delta) | SWI-REG prompts; capture `usageTurn.searchCalls*` |
| Long conversation | PSI-02 unit test | PARTIAL | 30+ turn thread; refer to earlier decision |
| My Knowledge | None in COST suite | BLOCKED | Authorised section query after long chat |
| Document generation | `sdp-01-pdf-deliverable` | PARTIAL (not routing) | “Draft CV” / PDF deliverable on Ultimate |
| Failed request | COST-01 error test + route release | PARTIAL (CA-04 safety) | Force 500 if possible in staging |
| Usage display | Static UI trace | BLOCKED | Compare activity row to `creditsLast` |

---

## 8. Defects to track (no fixes in ACCEPT-01)

1. **CA-04** — Possible credit debit on safety-blocked replies with zero tokens.  
2. **MR-04** — Premium short “light” questions may use economy model.  
3. **CA-05** — Aborted HTTP chat may leave daily turn incremented.  
4. **RQ-02** — Production answer quality for SWI-REG scenarios not re-verified in this pass.  
5. **Baseline** — No `usageTurn` fixture file for before/after savings claims.

---

## 9. Sign-off checklist (for Spencer)

- [ ] Manual UAT rows in §7 completed on **staging/local API** with Ultimate (or premium-eligible) account  
- [ ] At least one SWI-REG prompt: save `usageTurn` JSON for post-deploy comparison  
- [ ] Confirm safety-block path billing behaviour is acceptable or ticket CA-04  
- [ ] Approve GitHub checkpoint (`checkpoint(sarah): COST-02–06 — …`)  
- [ ] Separate approval for Railway production deploy  

---

## 12. Focused UAT follow-up (2026-12-11)

See **[SARAH-COST-ACCEPT-01_UAT_RESULTS.md](./SARAH-COST-ACCEPT-01_UAT_RESULTS.md)** and `docs/architecture/evidence/cost-accept-01-uat-*.json`.  
Local live run captured SWI gospel `usageTurn` (15 credits, 11 searches) but **CA-04 FAIL** locally (safety eval error → full LLM + 3 credits). Production/staging re-test required before full acceptance.

*End of SARAH-COST-ACCEPT-01.*