# SARAH-COST-00 — Personal Sarah credit consumption audit

**Status:** Read-only audit (no code, config, deploy, or pricing changes).  
**Date:** 2025-12-11  
**Branch inspected:** `recovery/sarah-tasks-integration` (includes SWI-MUSIC prefetch; metering logic unchanged).

---

## Executive summary

Spencer’s activity screenshot (roughly **47–172 credits** per visible turn, with **“Chat (tools)”** higher than plain **“Chat”**) is **consistent with the implemented metering formula**, not with a hidden flat fee of 172.

| Finding | Classification |
|--------|----------------|
| **1 Sarah credit ≈ ZAR 0.01** of *estimated* provider COGS, ceiling-rounded | **VERIFIED** |
| Per-turn charge is driven by **summed OpenAI `prompt_tokens` + `completion_tokens` across up to 5 tool rounds**, plus **2 credits per tool call** counted in `meteringToolRounds` | **VERIFIED** |
| **172 credits** ≈ **~ZAR 1.72** estimated cost → typical of **heavy multi-round research** (~300k–550k summed input on `gpt-4o-mini`, or tens of thousands on `gpt-4o` with many tools) | **PARTIAL** (tokens not logged per turn in prod UI; math verified locally) |
| Brave / Exa / page fetch **are not added to Sarah credits** | **VERIFIED** (platform absorbs; inflates tokens instead) |
| **One activity row = one completed chat HTTP request**, not one internal model call | **VERIFIED** |
| **No reserve/settle/refund** for chat credits; failed 500 responses do **not** record credits | **VERIFIED** |
| Pre-request gate uses **fixed 4-credit `CHAT-TURN` archetype**, which **does not match** post-hoc token billing | **VERIFIED** |
| Draft archetype table (`CHAT-TOOL: 2`, etc.) applies only when `archetype` is passed explicitly — **normal chat does not use it** | **VERIFIED** |

**Bottom line:** The product problem is real: **one research-heavy user turn can consume a large fraction of a Free 250 allowance** because (a) **multiple model passes** each resend the full prompt, (b) **prefetch + tool results** blow up context, and (c) **Ultimate tier uses `gpt-4o`**, which scales the same token pile ~**17×** on input vs mini. The conversion formula is **transparent in code** but **misaligned with user mental models** (credits ≠ “one message”; draft archetype numbers are not what users pay).

---

## 1. Exact credit formula

**Source:** `services/revenue/sarahCreditEstimator.js`

### 1.1 Unit and rates

| Constant | Value |
|---------|--------|
| `SARAH_CREDIT_UNIT_ZAR` | `0.01` (1 credit = 1 ZAR cent of estimated provider cost) |
| `USD_TO_ZAR_PLANNING` | `18.5` |
| **gpt-4o-mini** (per 1M tokens, ZAR) | input `0.15×18.5=2.775`, output `0.6×18.5=11.1` |
| **gpt-4o** (per 1M tokens, ZAR) | input `2.5×18.5=46.25`, output `10×18.5=185` |

### 1.2 Computation paths

**Path A — explicit `archetype` (fixed debit):**

If `input.archetype` is set and exists in `SARAH_CREDIT_ARCHETYPE_DEFAULTS`:

| Archetype | Credits |
|-----------|---------|
| CHAT-TURN | 4 |
| CHAT-TOOL | 2 |
| WORK-STEP | 6 |
| WORK-SUBMIT | 7 |
| DOC-SMALL | 15 |
| DEMO | 4 |

**Path B — token metering (normal Personal Sarah chat after OpenAI):**

Used when `handlePersonalSarahChat` returns `metering: { inputTokens, outputTokens, toolRounds, model }` **without** `archetype`.

```
providerCostZar = (inputTokens/1e6)×rateIn + (outputTokens/1e6)×rateOut
providerCostZar += toolRounds × 2 × SARAH_CREDIT_UNIT_ZAR   // +0.02 ZAR per tool call
credits = max(1, ceil(providerCostZar / 0.01))
displayArchetype = toolRounds > 0 ? "CHAT-TOOL" : "CHAT-TURN"
```

**Path C — fallback:** zero tokens and no archetype → **DEMO, 4 credits**.

**Classification:** **VERIFIED** (unit tests via local `node -e` against `estimateSarahCredits`).

### 1.3 Important contradictions

| Topic | Detail | Classification |
|-------|--------|----------------|
| Pre-request gate | `assertConsumerSarahCreditsForRequest` uses **`archetype: "CHAT-TURN"` → 4 credits** only (`personalSarahRoutes.js`) | **VERIFIED** |
| Post-request charge | Uses **summed tokens** from orchestrator | **VERIFIED** |
| Docs / COGS draft | `CHAT-TOOL: 2` suggests cheap tool chats | **VERIFIED** — **not applied** on token path |
| `reasoning_tokens` / cached input | Not read from `usage` | **NOT FOUND** in metering |
| External search | Not in formula | **VERIFIED** |

---

## 2. Request flow (one user-visible turn)

```mermaid
sequenceDiagram
    participant UI as Sarah PWA
    participant API as personalSarahRoutes
    participant Daily as consumerDailyChatUsage
    participant Meter as consumerSarahCreditMeter
    participant Orch as personalSarahOrchestrator
    participant OAI as OpenAI
    participant Web as Brave/Exa/Fetch

    UI->>API: POST /api/personal-sarah/chat
    API->>Meter: assertConsumerSarahCreditsForRequest (CHAT-TURN ~4)
    API->>Daily: reserveConsumerChatTurn (+1 daily count)
    API->>Orch: handlePersonalSarahChat
    opt Prefetch branch
        Orch->>Web: N× searchOpenWeb / readOpenWebPage (unmetered)
        Orch->>Orch: append prefetch block to system prompt
    end
    loop Up to 5 rounds
        Orch->>OAI: chat.completions + all tool schemas
        OAI-->>Orch: usage.prompt_tokens, completion_tokens, tool_calls?
        opt tool_calls
            Orch->>Web: searchOpenWeb / readOpenWebPage via tools
            Orch->>Orch: append tool JSON to messages
        end
    end
    Orch-->>API: reply + metering totals
    API->>Meter: recordShadowSarahCredits(metering)
    Meter->>Meter: estimateSarahCredits → debit shadow/enforce wallet
    API-->>UI: creditsShadow + creditsLast
```

**File anchors:**

| Step | File | Function |
|------|------|----------|
| Chat entry | `services/api/personalSarahRoutes.js` | `handlePersonalSarahChatRequest` |
| Daily cap | `services/revenue/consumerDailyChatUsage.js` | `reserveConsumerChatTurn` |
| Credit record | `services/revenue/consumerSarahCreditMeter.js` | `recordShadowSarahCredits` |
| Model loop | `services/sarah/personal/personalSarahOrchestrator.js` | `handlePersonalSarahChat` (while `round < 5`) |
| Estimator | `services/revenue/sarahCreditEstimator.js` | `estimateSarahCredits` |

**Classification:** **VERIFIED**

---

## 3. Token and model-call breakdown

### 3.1 Model selection

**Source:** `services/sarah/personal/personalSarahModelPolicy.js`

| Priority | Model | Tier label |
|----------|--------|------------|
| `OPENAI_MODEL` env | override | `ops_override` |
| Paid SKU (`premiumModels: true`) | `PERSONAL_SARAH_PREMIUM_MODEL` default **`gpt-4o`** | `premium` |
| Free | **`gpt-4o-mini`** | `default` |

**Catalogue:** `catalogueService.js` — all paid Sarah SKUs set `premiumModels: true`.

**Classification:** **VERIFIED**

### 3.2 Tool loop

- **Max rounds:** 5 (`while (round < 5)`).
- **Metering:** Each completion’s `usage.prompt_tokens` and `usage.completion_tokens` are **summed** across rounds.
- **`toolRounds`:** Incremented by **`choice.tool_calls.length`** each round (count of parallel tool calls, not “rounds” alone).

**Classification:** **VERIFIED**

### 3.3 Context included every round

Re-sent on **each** OpenAI call in the loop:

| Component | Source | Notes |
|-----------|--------|--------|
| System prompt | `buildPersonalSarahSystemPrompt` + context blocks | Capability rules, open-web guidance, PSI blocks |
| Tool definitions | `PERSONAL_SARAH_TOOL_DEFINITIONS` | Large union of core, learning, SDP, PSI, knowledge, news, **open web**, intelligence, network, recommendations |
| History | `buildWindowedChatHistory` | Up to **28 turns** default (`PERSONAL_SARAH_HISTORY_TURNS`, max 80) + rolling text summary up to **1400 chars** |
| Cross-session blurbs | `buildCrossSessionContextBlock` | Up to 6 prior sessions × ~220 chars |
| Prefetch blocks | music / entity / local service / etc. | Can include **10 searches × 8 results × ~520 char snippets** + **2× ~3500 char page excerpts** (music) |
| Tool outputs | JSON `content` per tool | Search snippets; `readOpenWebPage` up to **~4500 chars** excerpt |

**Classification:** **VERIFIED** (sizes from `conversationIntelligence.js`, `personalSarahConversationVoice.js`, `personalSarahMusicIntelligencePrefetch.js`).

### 3.4 Document PDF recovery

Extra OpenAI work in `recoverDocumentPdfAfterApproval` may run **after** the main loop; **token usage from recovery is not added to `metering`** in the main return path.

**Classification:** **PARTIAL** — under-billing risk for doc recovery; not the cause of 172-credit research rows.

---

## 4. Research provider cost (platform vs user)

| Provider | Invoked from | In Sarah credits? |
|----------|----------------|-------------------|
| Brave Search | `openWebSearchService.js` | **No** |
| Exa search/contents | `exaResearchProvider.js` / router | **No** |
| Safe fetch / page read | `openWebSafeFetch.js`, Exa contents | **No** |
| Google News RSS | search pipeline | **No** |

**Prefetch** (orchestrator, before first model call) may run **many** searches in parallel — e.g. SWI-MUSIC up to **10** `searchOpenWeb` calls + **2** deep reads — **unmetered as credits**, but snippets are injected into **system prompt** → **higher OpenAI input tokens** → **higher credits**.

**Duplicate work risk:** Prefetch can satisfy research, yet system instructions still push **`searchOpenWeb` / `readOpenWebPage` tools**, so the model may **repeat** searches in tool rounds.

**Classification:** **VERIFIED** (provider); duplicate-work risk **RECOMMENDATION** from architecture review.

---

## 5. Representative per-prompt cost table

Simulated via `estimateSarahCredits` (same code as production). **Not** Spencer’s actual token logs.

| Scenario | Model | Summed input | Output | Tool calls | Credits | UI label |
|----------|-------|-------------|--------|------------|---------|----------|
| Short chat | mini | 8k | 400 | 0 | **3** | Chat |
| Single search round | mini | 25k | 800 | 2 | **12** | Chat (tools) |
| Multi-round research | mini | 120k | 3k | 8 | **53** | Chat (tools) |
| Heavy (approaches screenshot) | mini | 350k | 4k | 12 | **126** | Chat (tools) |
| **~172 credit band** | mini | ~330k–400k est. | 4–5k | 10–14 est. | **~150–190** | Chat (tools) |
| Same token pile | **4o** | 80k | 3k | 10 | **~446** | Chat (tools) |
| Pre-gate check only | — | — | — | — | **4** | (not shown) |
| Work submit (fixed) | — | — | — | — | **7** | Work |

Mapping to Spencer’s screenshot (illustrative):

| Activity (from screenshot) | Likely driver |
|---------------------------|----------------|
| 47–84 “Chat” | Fewer tool calls; smaller summed tokens (gospel follow-ups in same thread still carry history) |
| 108–172 “Chat (tools)” | `toolRounds > 0`; large context + multiple `searchOpenWeb` / `readOpenWebPage` |
| 76 overview | Possible music prefetch on deploy + modest tool use |

**Why 172 is not “172 OpenAI tokens”:** Credits are **ZAR-cent COGS estimate**, not API token count.

**Classification:** Formula mapping **VERIFIED**; per-row token counts **NOT FOUND** (would need `auditLog` / OpenAI dashboard per `sessionId`).

---

## 6. Failed calls, refunds, retries

| Event | Daily `chatTurns` | Sarah credits |
|-------|-----------------|---------------|
| Chat **500** before success return | Already incremented | **Not recorded** (`recordShadowSarahCredits` not reached) |
| Chat success | Incremented | **Recorded once** per HTTP request |
| Safety block reply (orchestrator) | Incremented | **4 DEMO credits** if metering omitted (**PARTIAL** — edge case) |
| Credit “reservation” | — | **NOT FOUND** — post-hoc debit only |
| Refund on failure | — | **NOT FOUND** for chat |
| Top-up clawback | — | `debitConsumerTopUpBalance` (RS06 refunds only) |

**Enforcement:** `revenueConfig.js` default `rs02Limits: "shadow"` — credits accrue in `shadowCreditsMicro` / UI but **do not block** unless env forces `enforce`.

**Classification:** **VERIFIED** except safety-block metering (**PARTIAL**).

---

## 7. Activity ledger vs charges

| Aspect | Behaviour | Classification |
|--------|-----------|----------------|
| Storage | `personal_sarah.usage/{periodKey}` → `shadowCreditRecent` (max **50** events) | **VERIFIED** |
| One event per | Successful `recordShadowSarahCredits` call (chat, work steps) | **VERIFIED** |
| Fields shown | `credits`, `archetype`, `messagePreview`, `sessionId`, `interaction`, `surface` | **VERIFIED** |
| UI labels | `users/js/app.js` — `CHAT-TOOL` → **“Chat (tools)”** | **VERIFIED** |
| Token detail in UI | **Not exposed** | **NOT FOUND** |
| `dailyCreditSoftCap` | Returned from quota API | **Enforcement NOT FOUND** in meter |
| Voice STT/TTS | Separate endpoints | **NOT FOUND** in `recordShadowSarahCredits` |

---

## 8. Plan sustainability (catalogue allowances)

**Source:** `services/revenue/catalogueService.js` (`monthlyCredits` on entitlement templates).

| Tier | Monthly credits | Daily chat cap (legacy) | Premium model |
|------|----------------|-------------------------|---------------|
| Free | **250** | 20 | mini |
| Plus | **2800** | 100 | 4o |
| Premium | **5500** | 300 | 4o |
| Ultimate | **11000** | 1000 | 4o |

**Heavy research turns (~172 credits) per month before exhaustion (credits only):**

| Tier | ~172-credit turns/month |
|------|-------------------------|
| Free | **~1** (250 ÷ 172) |
| Plus | ~16 |
| Premium | ~31 |
| Ultimate | ~63 |

**Moderate tool chat (~50 credits):** Free **~5**/month; Ultimate **~220**/month.

**Soft cap (`dailyCreditSoftCap`):** Free **50** credits/day in catalogue — **not enforced** in meter; UI/quota hint only.

**Ultimate “disappearing fast”:** If Spencer is on Ultimate with **`gpt-4o`**, the **same research behaviour** can cost **multiples** of mini (simulation: 80k summed input → **~446 credits** vs **~53** on mini for 120k). Screenshot values (**47–172**) resemble **mini-scale** token totals or **moderate** 4o usage — confirm via quota API `intelligence.modelTier` and Railway `OPENAI_MODEL` / `PERSONAL_SARAH_PREMIUM_MODEL`.

**Classification:** Allowances **VERIFIED**; Spencer’s live model tier **RECOMMENDATION** to confirm in app.

---

## 9. Identified inefficiencies

| # | Issue | Impact | Classification |
|---|--------|--------|----------------|
| I1 | **Summed tokens across up to 5 full-context passes** | Dominant cost driver for tool research | **VERIFIED** |
| I2 | **Prefetch + tool duplication** | Extra Brave/Exa + fatter prompt + redundant tool rounds | **VERIFIED** / **RECOMMENDATION** |
| I3 | **Large tool schema payload every call** | Fixed input overhead per round | **VERIFIED** |
| I4 | **28-turn history** in long music threads | Each round re-sends full thread | **VERIFIED** |
| I5 | **Premium model on paid tiers** without research-specific routing | Same prompt on 4o multiplies COGS | **VERIFIED** |
| I6 | **Pre-gate 4 credits vs真实 172** | Enforce mode would misleadingly allow huge deficit until month end | **VERIFIED** |
| I7 | **External search unmetered** | Margin risk for ZiricAI; hidden from user credits | **VERIFIED** |
| I8 | **No prompt-cache token accounting** | Unknown savings; cannot verify caching | **NOT FOUND** |
| I9 | **Voice not in credit ledger** | Activity filter “Voice” may be empty or separate | **PARTIAL** |

---

## 10. Prioritised optimisation recommendations (post-audit; no implementation in COST-00)

| Priority | Recommendation | Aligns with Astra goals |
|----------|----------------|-------------------------|
| P0 | **Log per-turn metering** to `auditLog` / optional user-facing breakdown (`inputTokens`, `outputTokens`, `toolRounds`, `model`, `rounds`) | Transparent usage |
| P0 | **Reconcile pre-gate estimate** with expected token path (or reserve max + settle actual) | Fair billing |
| P1 | **One research cycle policy:** if prefetch band filled, suppress redundant tool searches (tool_choice / instructions) | One intelligent cycle |
| P1 | **Cap prefetch injection size** (summarise snippets before system prompt) | Efficient context |
| P1 | **Reduce tool rounds** or batch tool calls; stricter stop when prefetch present | Controlled tool rounds |
| P2 | **Route simple follow-ups** to mini on paid tiers; 4o only when complexity warrants | Model routing |
| P2 | **Prompt caching** eligibility review (static prefix factored); measure `cached_tokens` | Better caching |
| P2 | **Refund daily chat + credits** on 500 after `reserveConsumerChatTurn` | Fair billing |
| P3 | **Meter Brave/Exa** internally (margin), optional credit surcharge or research quota | Sustainability |
| P3 | **Enforce or warn on `dailyCreditSoftCap`** | Free tier protection |

All rows: **RECOMMENDATION** (no code changed in this audit).

---

## 11. Evidence index

| Artifact | Path |
|----------|------|
| Credit estimator | `services/revenue/sarahCreditEstimator.js` |
| Meter / ledger | `services/revenue/consumerSarahCreditMeter.js` |
| Chat route | `services/api/personalSarahRoutes.js` (`handlePersonalSarahChatRequest`) |
| Orchestrator loop | `services/sarah/personal/personalSarahOrchestrator.js` |
| Model policy | `services/sarah/personal/personalSarahModelPolicy.js` |
| History window | `services/sarah/personal/psi/conversationIntelligence.js` |
| Open web tools | `services/sarah/personal/personalSarahOpenWebTools.js` |
| Music prefetch | `services/sarah/personal/personalSarahMusicIntelligencePrefetch.js` |
| Catalogue allowances | `services/revenue/catalogueService.js` |
| Enforcement defaults | `services/revenue/revenueConfig.js` |
| Activity UI | `users/js/app.js` (`SARAH_USAGE_ARCHETYPE_LABELS`, recent activity) |
| Local formula checks | `node -e` invoking `estimateSarahCredits` (2025-12-11) |

---

## 12. Stop point / next step

**SARAH-COST-00 complete.** No repository commit was made for this document per audit restrictions; the file exists locally at `docs/architecture/SARAH-COST-00_CREDIT_CONSUMPTION_AUDIT.md` for review.

**Spencer — optional confirmation to sharpen PARTIAL items:**

1. On sarah.ziricai.com Profile / quota (or `GET /api/personal-sarah/quota`): note **`intelligence.modelTier`** and **`premiumModels`** during a heavy session.
2. Export usage CSV (`/api/personal-sarah/usage/export?format=csv`) and match one **172-credit** row’s timestamp to Railway **`auditLog` `personal_sarah_chat`** → `creditsShadow` payload (if logged with token fields — today **may not include tokens**; P0 recommendation).

After review, a separate brief (e.g. **SARAH-COST-01**) can scope metering fixes without reducing research quality.