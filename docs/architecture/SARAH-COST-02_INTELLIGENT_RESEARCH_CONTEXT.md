# SARAH-COST-02 — Intelligent research & context optimisation (architecture review)

**Status:** Read-only architecture review — **no implementation, commit, or deploy** in this document.  
**Prerequisites:** [SARAH-COST-00](./SARAH-COST-00_CREDIT_CONSUMPTION_AUDIT.md) (accepted), [SARAH-COST-01](./SARAH-COST-01_PER_TURN_USAGE_INSTRUMENTATION.md) (local).  
**Authorisation boundary:** Implement only after explicit approval of this design (and recommended COST-01.1 instrumentation).

---

## 1. Problem statement

Personal Sarah can spend **most of a Free monthly allowance on one research turn** not because the answer must be expensive, but because the pipeline:

1. Runs **many prefetch searches** (e.g. up to 10× `searchOpenWeb` for SWI-MUSIC).
2. Injects large snippets into the **system prompt**.
3. Still exposes **`searchOpenWeb` / `readOpenWebPage` tools** and may repeat the same work in up to **5 model rounds**.
4. **Re-sends** full history + tool JSON on every OpenAI call.

**COST-02 goal:** Cut **waste** (duplicate provider calls, redundant context bytes, unnecessary tool rounds) while preserving answer quality, safeguards, and tier-appropriate models.

**Non-goal:** Universal “max 2 searches” caps; complex questions may legitimately need more evidence.

---

## 2. Evidence from COST-01 (measurement)

| Signal | Use in COST-02 |
|--------|----------------|
| `turnId` | Correlate before/after optimisation on same prompt suite |
| `inputTokens` / `modelCalls` / `toolRoundCount` | Primary success metrics |
| `searchCalls` / `pageExtractions` | Provider waste metrics |
| `prefetchKinds` + `toolInvocations` | Detect duplicate research (*inference only* until COST-01.1) |
| `creditsCalculated` | Must fall or stay flat vs baseline on regression prompts |

**Instrumentation gap (blocking precise tuning):** See [COST-01 discrimination table](./SARAH-COST-01_PER_TURN_USAGE_INSTRUMENTATION.md#instrumentation-discrimination-check-pre-cost-02). Plan **COST-01.1** as phase 0.

---

## 3. Current architecture (waste paths) — VERIFIED from code

```mermaid
flowchart TB
    subgraph turn [One user-visible turn]
        A[prefetch branch] --> B[system prompt += large block]
        B --> C[OpenAI round 1..5]
        C --> D{tool_calls?}
        D -->|yes| E[searchOpenWeb / readOpenWebPage]
        E --> C
        D -->|no| F[reply]
    end
    A --> G[searchOpenWeb x N parallel]
    G --> H[readOpenWebPage x deep URLs]
    E --> G
```

| Path | File(s) | Waste pattern |
|------|---------|----------------|
| Prefetch bands | `personalSarah*Prefetch.js`, `personalSarahOrchestrator.js` | Mutual exclusion (`else if`) — only **one** prefetch type per turn, but each can be **multi-query** |
| Music example | `personalSarahMusicIntelligencePrefetch.js` | Up to **10** searches + **2** deep reads — all unmetered to credits but inflate tokens |
| Tools | `personalSarahOpenWebTools.js` | Same `searchOpenWeb` stack as prefetch |
| Model loop | `personalSarahOrchestrator.js` | Full messages + all tool schemas every round |
| History | `conversationIntelligence.js` | Default **28** turns + summary in system addon |

---

## 4. COST-02 — Four components (design)

### 4.1 Research deduplication (Component A)

**Intent:** If prefetch already retrieved evidence for the active research intent, **do not** immediately issue redundant tool searches for the same intent.

**Design:**

| Layer | Proposal |
|-------|----------|
| **Turn-scoped evidence registry** | New `personalSarahTurnEvidence.js` — created when prefetch runs or first tool search; lives for `turnId` only (AsyncLocalStorage alongside usage collector). |
| **Keys** | Normalised query hash + URL hash (no raw query in persisted usage). |
| **Prefetch registration** | After prefetch merge, register snippet summaries + URLs + “served query hashes” on registry. |
| **Tool gate** | In `executePersonalSarahOpenWebTool`, before `searchOpenWeb`: if hash hit in registry, return **cached formatted payload** (same shape as live search) and record `origin: cache_hit` in usage (COST-01.1). |
| **Model policy** | When `registry.hasPrefetch(intent)` and block non-empty, system addendum: *“Open web prefetch already attached — do not call searchOpenWeb for the same chart/local topic unless a specific gap is named.”* Optionally `tool_choice` → `none` for first round only (higher risk; prefer soft instruction + cache first). |

**Edge cases:**

- User asks follow-up needing **different** query → new hash → new search allowed.
- Prefetch returned **zero** results → tools remain encouraged (existing prefetch copy already says this for music).

**Classification:** RECOMMENDATION until implemented.

---

### 4.2 Evidence reuse (Component B)

**Intent:** Keep search results and page excerpts **addressable within the turn** across tool rounds without re-fetching or re-appending duplicate megabytes to `messages[]`.

**Design:**

| Mechanism | Detail |
|-----------|--------|
| **Registry store** | `Map<urlHash, excerptRef>` + `Map<queryHash, SearchResult[]>` |
| **Tool result slimming** | Tool message returns `{ success, summaryRef: "evidence://turn/3", preview: first 800 chars }` instead of full JSON on repeat |
| **Model context** | Full evidence stays in **system-side turn block** (single copy); tool rounds reference IDs |
| **Compatibility** | First tool call still returns full formatted text for model comprehension; subsequent identical calls return cache notice |

**Success metric:** Same `turnId` — `pageExtractions` and duplicate query hashes → **0** after optimisation; `inputTokens` drop on rounds 2+.

**Classification:** RECOMMENDATION.

---

### 4.3 Context optimisation (Component C)

**Intent:** Reduce bytes re-sent every model round without losing thread continuity.

**Proposals (phased, low risk first):**

| Phase | Change | Risk |
|-------|--------|------|
| C1 | **Truncate tool `content`** in `currentMessages` after model has “seen” full text once — keep last round full, prior tool bodies → refs | Medium — test tool-loop regressions |
| C2 | **Research turns:** cap injected prefetch block size (e.g. summarise to top-N chart rows before system prompt) | Low — quality test on SWI-REG-006 |
| C3 | **Dynamic history cap** — if `systemPrompt` + prefetch > threshold, reduce `turnCap()` for this turn only | Medium |
| C4 | **Prompt caching** — static prefix ordering (identity + tools) for OpenAI cached tokens; measure `cachedInputTokens` | Low instrumentation, variable $ savings |

**Out of scope for COST-02 strict:** Cross-turn memory changes (COST-03).

**Classification:** RECOMMENDATION.

---

### 4.4 Bounded research (Component D)

**Intent:** Sensible limits with **complexity escalation**, not a flat cap.

**Proposed policy object** (`personalSarahResearchBudget.js`):

| Knob | Simple factual | Standard research | Deep research (explicit chart/local/music intent) |
|------|----------------|-------------------|---------------------------------------------------|
| Prefetch queries | 0–1 | 2–4 | up to **8** (not 10) after dedup |
| Tool `searchOpenWeb` / turn | 2 | 4 | 6 |
| `readOpenWebPage` / turn | 1 | 3 | 4 |
| Model tool rounds | 2 | 3 | 5 (current max) |
| Max prefetch chars in system | 8k | 16k | 24k |

**Escalation:** Classify via existing detectors (`messageLooksLikeMusicIntelligence`, local service, entity, etc.) — already in orchestrator.

**When budget exhausted:** Model receives structured “budget exhausted — synthesise from evidence below” (no silent failure).

**Classification:** RECOMMENDATION.

---

## 5. Implementation phases (proposed)

| Phase | Deliverable | Depends on | Behaviour change? |
|-------|-------------|------------|---------------------|
| **0 — COST-01.1** | Prefetch vs tool vs duplicate event tags | COST-01 | No |
| **1 — Dedup cache** | Turn evidence registry + tool cache hits | 0 | Yes — fewer provider calls |
| **2 — Prefetch-aware prompts** | Orchestrator instructions + optional search budget | 1 | Yes — fewer tool calls |
| **3 — Context slimming** | Tool message truncation / prefetch summarise | 1–2 | Yes — lower tokens |
| **4 — Regression** | Extend tests: SWI-REG-006 + fixed “heavy research” prompts; compare `usageTurn` | 1–3 | — |

**Strict restrictions during COST-02 (per programme):**

- No change to `estimateSarahCredits` formula (COST-05).
- No change to model tier policy (COST-04).
- No Voice changes.
- No PWA transparency (COST-06).

---

## 6. Test & acceptance plan

| Test | Acceptance |
|------|------------|
| **SWI-REG-006** (music/gospel) | Answer quality **not regressed** (Spencer UAT + chart evidence still cited) |
| **SWI-REG-005** (local service) | Named providers/prices still appear when available |
| **Cost regression suite** (new `test/sarah-cost-02-research-budget.test.mjs`) | Mocked orchestration: prefetch + identical tool query → **one** provider search recorded |
| **usageTurn benchmarks** | Median `searchCalls` and `inputTokens` ↓ ≥30% on canned “gospel trending ZW” scenario vs COST-01 baseline capture |

Store baseline `usageTurn` JSON fixtures after first COST-01 deploy.

---

## 7. Carry-forward gaps (your three + programme)

| Gap | COST-02 touch | Later |
|-----|---------------|-------|
| Early exits consume daily chat | Not primary | **COST-05** — refund / don’t reserve daily turn until orchestrator starts |
| Document recovery not in orchestrator metering | Optional: merge recovery usage into `metering` return | COST-02 phase 3 or COST-05 |
| Activity UI credits-only | Not in scope | **COST-06** — surface `usageTurn` breakdown |

---

## 8. File-level implementation map (when approved)

| New / modified | Purpose |
|----------------|---------|
| `personalSarahTurnEvidence.js` | Turn-scoped cache + hashes |
| `personalSarahResearchBudget.js` | Intent → limits |
| `personalSarahTurnUsage.js` | COST-01.1 event arrays |
| `openWebSearchService.js` | `origin` param on search/read |
| `personalSarahOpenWebTools.js` | Cache-before-network |
| `personalSarahOrchestrator.js` | Budget + slimmer tool messages + prefetch messaging |
| `personalSarah*Prefetch.js` | Register evidence; respect budget caps |
| `test/sarah-cost-02-*.test.mjs` | Dedup + budget unit tests |

---

## 9. Programme sequence (confirmed)

| Milestone | Focus | Status |
|-----------|--------|--------|
| COST-00 | Audit | Complete |
| COST-01 | Instrumentation | Local verified |
| **COST-01.1** | Discrimination tags | **Recommended before COST-02 code** |
| **COST-02** | Research + context optimisation | **This review — await approval** |
| COST-03 | Prompt / window efficiency | Following |
| COST-04 | Model/provider routing | Following |
| COST-05 | Fair credit accounting | Following |
| COST-06 | App transparency | Later |

---

## 10. Decision requested

1. **Accept** COST-02 architecture (four components + phased delivery).  
2. **Approve** COST-01.1 as phase 0 (instrumentation only, still no pricing change).  
3. **Authorise** implementation + local tests (still no deploy until Spencer says).  
4. **Optional:** Capture baseline `usageTurn` from production after COST-01 deploy for A/B comparison.

**Stop point:** Phase 1 + COST-01.1 implemented locally (see `personalSarahTurnEvidence.js`, open-web cache). Phases 2–4 await approval after UAT.

---

## Appendix — Phase 1 implementation notes (local)

| Item | Status |
|------|--------|
| Turn evidence registry | `personalSarahTurnEvidence.js` on usage collector |
| Cache-before-network | `searchOpenWeb` / `readOpenWebPage` |
| Prefetch `usageOrigin` | All `*Prefetch.js` + tools `tool` |
| Orchestrator reuse hint | When `evidenceSearchEntries > 0` |
| Usage discrimination | `searchCallsPrefetch`, `searchCallsTool`, `searchCallsDuplicate`, `searchCallsCacheHit`, event arrays (hashes only in persisted records) |
| Tests | `test/sarah-cost-02-phase1.test.mjs` |