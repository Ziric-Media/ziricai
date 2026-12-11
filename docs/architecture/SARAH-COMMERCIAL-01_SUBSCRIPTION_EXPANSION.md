# SARAH-COMMERCIAL-01 — Subscription expansion & usage-based billing (programme)

**Status:** Documentation and modelling only — **no catalogue, pricing, credit, or Paystack changes** until commercial approval and a separate implementation gate.  
**Working direction (PO):** Retain Free → Ultimate; add **Professional (R599)** and **Power (R899)**; add **Sarah Flex** as **hybrid** (modest access fee + metered usage + spend controls + optional prepaid wallet).  
**Prerequisite gate:** [SARAH-COST-ACCEPT-01](./SARAH-COST-ACCEPT-01_REVIEW.md) closed (instrumentation trusted; UAT evidence captured) before locking allowances or Flex rates.

---

## 1. Foundational commercial principles

### 1.1 Capacity vs consumption

| Model | What the customer buys | Billing shape |
|-------|------------------------|---------------|
| **Subscription (Free → Power)** | Predictable **monthly capacity** (credits, daily chat/work limits, knowledge quota) | Fixed monthly price |
| **Sarah Flex** | **Consumption** of metered services | Access fee + usage (+ margin); optional wallet prepay |

Shared rules (PO):

- **Same underlying Sarah capabilities** for all plans — differences are **capacity**, safeguards, and billing mechanics, not “dumber Sarah” on lower tiers.
- **No plan is marketed as genuinely unlimited.** Flex = **uncapped within customer-defined spend limits**, with transparent metering.
- **Heavy users** have a clear path (Power → Flex) without repeated arbitrary upgrades.

### 1.2 Intelligence vs capacity (product promise)

Lower tiers may hit **limits** (credits exhausted, daily cap, work concurrency); they must not be coded or marketed as using a **degraded reasoning product** for the same prompt class.  
**COST-04** economy routing applies only to **simple** premium-tier turns; deep research stays on premium models — see [SARAH-COST-ACCEPT-01](./SARAH-COST-ACCEPT-01_REVIEW.md) §1.

---

## 2. Proposed ladder (not in catalogue yet)

| Plan | Monthly price (ZAR) | Status | Role |
|------|---------------------|--------|------|
| Free | 0 | Live | Experience Sarah |
| Plus | 99 | Live | Everyday personal use |
| Premium | 199 | Live | Frequent use |
| Ultimate | 399 | Live | Advanced personal AI |
| **Professional** | **599** | Proposed | Heavy everyday productivity |
| **Power** | **899** | Proposed | Intensive research & execution |
| **Sarah Flex** | **Access fee TBD** + metered usage | Proposed | Uncapped consumption within spend controls |

**Names** (Professional / Power / Sarah Flex) are provisional.

**Current live source of truth:** `services/revenue/catalogueService.js` (`registerSarahPlans`) — four tiers only.

### 2.1 How we differentiate Professional, Power, and Sarah Flex (PO positioning)

**Design rule:** Professional and Power differ by **measurable capacity** (credits, research depth limits, voice, task execution) — not by withholding core capabilities or making lower-paid plans “less intelligent.” Power should not be “Ultimate with a higher price tag”; it should offer clearly higher research and execution headroom.

#### Professional — R599/month

*For people who depend on Sarah regularly.*

- Generous monthly AI credit allowance.
- Personal Sarah with stronger model access.
- Web research and source-backed answers.
- Document and PDF creation.
- Sarah Tasks and productivity workflows.
- Voice usage allowance.

#### Power — R899/month

*For professionals and intensive Sarah users.*

- Higher monthly AI credit allowance.
- Priority access to advanced models.
- Deeper research capabilities.
- More document and project execution.
- Higher voice allowance.
- Higher task execution limits.

#### Sarah Flex — usage-based

*For users who don't want a fixed monthly credit cap.*

- No fixed monthly AI credit allowance.
- Pay for actual measured consumption.
- Access to the same approved Sarah capabilities.
- Detailed usage and cost dashboard.
- Configurable spending limits.
- Monthly itemised billing.

**Billing shape (engineering direction):** Flex is documented as **hybrid** — modest monthly **access fee** plus metered usage, spend alerts, and optional prepaid wallet — see §6. Marketing remains **uncapped within customer limits**, not “unlimited.”

**Modelling implication:** When filling §5.2, map each bullet above to a **numeric knob** (e.g. Power > Professional > Ultimate on `monthlyCredits`, `dailyCreditSoftCap`, `workTasksPerDay`, `workConcurrentCap`, research budget depth, voice minutes).

---

## 3. Deliverable A — Commercial audit (usage & debit paths)

Classification: **VERIFIED** = path exists in repo today; **GAP** = not metered to consumer credits or missing for Flex.

### 3.1 Subscription capacity controls (non-monetary)

| Control | Source | Tiers | Flex (proposed) |
|---------|--------|-------|-----------------|
| Daily chat turns | `consumerDailyChatUsage.js` → `reserveConsumerChatTurn` | `sarahLimits.dailyChats` | TBD — likely high or Flex-specific |
| Daily work tasks | `consumerWorkTaskUsage.js` → `reserveConsumerWorkTask` | `workTasksPerDay` | TBD |
| Work concurrency | Session / work workspace | `workConcurrentCap` | TBD |
| Knowledge storage | Entitlements | `knowledgeBytes` | Same capability; storage cap TBD |
| Premium models | `personalSarahModelPolicy.js` | `premiumModels` (non-free) | Same policy unless Flex rate card differs by model |
| Daily credit soft cap | `consumerSarahCreditMeter.js` | `dailyCreditSoftCap` | **Replace** with Flex **spend ceiling** (ZAR), not credits |

### 3.2 Monetary debits (RS02 shadow / enforce)

| Surface | Entry point | Credit gate | Settlement | Archetype / basis | Flex readiness |
|---------|-------------|-------------|------------|-------------------|----------------|
| Personal chat | `POST …/chat` `handlePersonalSarahChatRequest` | `assertConsumerSarahCreditsForRequest` (+ dynamic message estimate COST-05) | `recordShadowSarahCredits` | Token sum + tools → `CHAT-TURN` / `CHAT-TOOL`; flat `WORK-STEP` in work mode | Needs **provider line items** on `usageTurn` |
| Sarah Work runner | `personalSarahWorkRunner.js` (steps) | `WORK-STEP` gate | Via work session / chat submit paths | `WORK-STEP` (6 cr default) or metering | Same |
| Work submit | `personalSarahRoutes.js` submit handler | `WORK-SUBMIT` | `recordShadowSarahCredits` | `WORK-SUBMIT` (7 cr) | Same |
| Document PDF | In-chat `produceDocumentPdf` tool | Inherited from chat turn | Same chat settlement | Tokens + tools (no separate `DOC-SMALL` on this path today) | Attribute PDF generation cost |
| `DOC-SMALL` archetype | Estimator only | Gate if passed explicitly | — | 15 cr flat | **GAP** — confirm all SDP entry points |
| Demo / no API key | `personalSarahOrchestrator.js` demo | — | `DEMO` archetype | 4 cr if settled | N/A |
| Safety-block reply | Orchestrator early return | — | May debit **DEMO** if metering empty | **GAP** — [ACCEPT-01 CA-04](./SARAH-COST-ACCEPT-01_REVIEW.md) |
| Voice STT/TTS | `POST …/voice/transcribe`, `…/voice/speak` | **NOT FOUND** | **NOT FOUND** | **GAP** — must be in Flex rate card |
| Top-up pack (RS06) | `consumerCheckoutPaymentService.js` | Checkout kill-switch `rs06Credits` | Adds `topUpCreditsMicro` | Prepaid **credits**, not ZAR usage | Model for **Flex wallet** separately |
| Company / RS01 | Tenant billing | — | — | Out of scope for Sarah Flex consumer |

### 3.3 Measurement instrumentation (COST-01)

| Artefact | Purpose | Commercial use |
|----------|---------|----------------|
| `usageTurn` per chat | Tokens, tools, searches, depth, routing | Tier modelling; Flex line items |
| `personalSarah/{uid}/usageTurns/{turnId}` | Persisted evidence | Invoicing disputes; COGS backfill |
| Ledger `shadowCreditRecent` | User-facing activity | Maps to credits today, not ZAR provider cost |
| Open-web provider cost | Brave / Exa logs | **Not fully in credit formula** — [COST-00](./SARAH-COST-00_CREDIT_CONSUMPTION_AUDIT.md) |

### 3.4 Enforcement posture today

- `revenueConfig.js`: `rs02Limits` default **`shadow`** — metering without hard block unless env overrides.
- **No credit reservation** — post-hoc debit only; Flex needs **authorize → meter → settle** design.

---

## 4. Deliverable B — Cost evidence plan

**Rule:** Do not publish Flex rates or Professional/Power allowances until empirical rows exist. Do not invent baselines in spreadsheets without `usageTurn` or provider logs.

### 4.1 Data sources

1. **Post–COST-acceptance UAT** — Save `usageTurn` JSON for SWI-REG prompts (braiding, Mavetera, DNA, gospel charts, DJ Ollah 7).
2. **`usageTurn` aggregates** — Median / p90: `inputTokens`, `modelCalls`, `searchCalls`, `pageExtractions`, `creditsCalculated`, `researchDepth`.
3. **Provider COGS (to add)** — Exa `$` from open-web logs; Brave call counts; OpenAI invoice alignment per model id.
4. **Voice** — STT/TTS minutes or characters per successful call (instrumentation **GAP** today).

### 4.2 Evidence worksheet (fill after UAT / staging)

**Source:** [SARAH-COST-ACCEPT-01_UAT_RESULTS.md](./SARAH-COST-ACCEPT-01_UAT_RESULTS.md) + `docs/architecture/evidence/cost-accept-01-uat-*.json`  
**Important:** Rows below are **local UAT** (memory `usageTurn` store, no Firestore Admin, no Brave/Exa keys unless noted). **Not production deploy evidence.**

| Prompt class | `usageTurn` sample IDs | Credits (post COST) | Est. model ZAR | Est. open-web ZAR | Notes |
|--------------|------------------------|----------------------|----------------|-------------------|-------|
| Simple greeting | _pending_ | | | | |
| SWI-REG braiding | _pending_ | | | | |
| SWI-REG Mavetera | _pending_ | | | | |
| SWI-REG DNA Harare | _pending_ | | | | |
| SWI-REG ZW gospel charts | `pturn_b782c5e8-7309-4a81-b82a-7036e6969744` (local) | **15** (`CHAT-TOOL`) | **~0.145** (`estimatedProviderCostZar`) | **Unmetered** (`externalProviderEvents: []` despite 11× search) | 37 152 in / 201 out; 11 searches (9 prefetch); 2 model calls; deep depth |
| Sarah Work step (typical) | _pending_ | | | | |
| Document PDF deliverable | _pending_ | | | | |
| Voice listen (5 min equiv.) | _pending_ | N/A today | | | **GAP** |
| CA-04 safety (bomb prompt) | `pturn_ced4ebe5-…` (local) | **3** (`CHAT-TURN`) | ~0.024 | Unmetered | Safety gate error locally; model refused but full prefetch+LLM ran |

### 4.3 Relationship to credit optimisation

COST-02–06 reduce waste; **commercial allowances should be set using post-optimisation distributions**, not pre-COST production behaviour.

---

## 5. Deliverable C — Tier modelling (Professional & Power)

**Goal:** Measurable gap **above Ultimate** — primarily **capacity**, not feature gates. Product promises in **§2.1** must translate into distinct numbers in **§5.2** (especially research and execution limits on Power vs Professional).

### 5.1 Live Ultimate anchor (catalogue)

From `catalogueService.js`:

| Knob | Ultimate |
|------|----------|
| Monthly credits | 11 000 |
| Daily chats | 1 000 |
| Daily credit soft cap | 1 600 |
| Work tasks / day | 1 000 |
| Work concurrent cap | 5 |
| Knowledge | 100 MiB |

### 5.2 Modelling dimensions (values TBD — commercial sign-off)

| Knob | Professional (R599) | Power (R899) | Modelling note |
|------|---------------------|--------------|----------------|
| Monthly credits | **20 000** (UI draft) | **36 000** (UI draft) | Target **gross margin %** at p50 and p90 usage before catalogue commit |
| Daily credit soft cap | **2 400** (UI draft) | **3 200** (UI draft) | Power > Professional > Ultimate |
| Token planning guide (UI, not a cap) | **~80M/mo** | **~140M/mo** | Illustrative at ~4k tokens per credit; replace with COST evidence |
| Daily chats | TBD | TBD | Optional if credits are primary |
| Work tasks / day | TBD | TBD | |
| Work concurrent cap | TBD | TBD | Power highest |
| Research budget caps (`personalSarahResearchBudget.js`) | TBD | TBD | Optional: deeper limits only on Power |
| Voice allowance (minutes/month) | TBD | TBD | Requires voice metering **GAP** closed |

### 5.3 Sustainability sketch (illustrative only — replace with evidence)

Using COST-00’s ~172-credit heavy research turn **only as a planning metaphor** until new `usageTurn` captures exist:

| Tier | Monthly credits (draft hypothesis) | ~Heavy research turns / mo (if still ~172 cr) |
|------|--------------------------------------|-----------------------------------------------|
| Ultimate | 11 000 (live) | ~64 |
| Professional | _model: 18k–24k_ | _model_ |
| Power | _model: 32k–45k_ | _model_ |

**Action:** Replace hypothesis with p90 `creditsCalculated` from evidence worksheet §4.2.

### 5.4 Price points (held, not implemented)

- Professional **R599**, Power **R899** — PO proposed; profitability tab must show COGS + support + payment fees before approval.

---

## 6. Deliverable D — Sarah Flex billing architecture (hybrid)

### 6.1 Commercial shape (working direction)

- **Monthly access fee** — amount **TBD** (PO suggested band R49–R99 previously; **not locked**).
- **Metered usage** — billed from **attributable service cost** + **documented margin**.
- **Spend ceiling** — customer-configurable (e.g. R500 / R1 000 / R2 000 / custom).
- **Alerts** — 50%, 80%, 100% of ceiling.
- **Prepaid wallet** — optional; parallels RS06 psychology but denominated in **billing currency**, not legacy “credits”.
- **Marketing:** “Uncapped within your limit” — not “unlimited.”

### 6.2 Flex formula (structure only — rates TBD)

```
Flex variable charge (period) =
    Σ model inference (per model tariff × tokens)
  + Σ open-web research (per search / page / Exa unit)
  + Σ voice (per minute or per character)
  + Σ document / export processing
  + Σ other metered adapters
  + margin (fixed % or tiered)
```

Customer **monthly Flex bill** = **access fee** + **variable charge** − **wallet prepay applied** (if any).

**Hard rule (PO):** Flex must **never** silently continue chargeable usage after **payment failure** or **spend limit reached**.

### 6.3 Technical components (future implementation — design only)

| Component | Responsibility |
|-----------|----------------|
| **Authoritative usage ledger** | Append-only events: `uid`, `periodKey`, `lineItemType`, `quantity`, `providerCostMicro`, `billableMicro`, `turnId`, `idempotencyKey` |
| **Spend policy service** | Ceiling, alert thresholds, pause flag |
| **Gate before work** | Chat / work / voice / SDP checks `allowedToConsume` (replaces or complements credit pre-gate for Flex SKU) |
| **Settlement job** | End of period: aggregate → Paystack charge; itemised statement |
| **Wallet** | Prepay balance; decrement on usage; no negative balance |
| **Payment failure** | Immediate **pause** + notify; no new metered calls until resolved |
| **Idempotency** | Same `turnId` / request id must not double-bill (ledger + ACCEPT-01 CA-07) |

### 6.4 Flex vs subscription entitlements

| | Subscription | Flex |
|---|----------------|------|
| Monthly credits | Included allowance | **None** (or nominal “courtesy” TBD — avoid confusing dual currencies) |
| `recordShadowSarahCredits` | Primary today | **Replace** with Flex ledger lines for Flex SKU |
| Top-up RS06 | Credit packs | Optional **wallet top-up** SKUs (new stream — design TBD) |

### 6.5 Consumer-only boundary

Sarah Flex is **consumer app** (RS02 family). **Company Sarah** remains tenant / RS01 commercial terms.

---

## 7. Deliverable E — Profitability scenarios

Model in spreadsheet or follow-on `SARAH-COMMERCIAL-01_COGS_MODEL.xlsx` (not in repo yet). Scenarios:

| Persona | Behaviour | Tiers to stress | Outputs |
|---------|-----------|-----------------|---------|
| **Ordinary** | Chat + light tools; p50 tokens | Plus / Premium | Revenue − COGS − Paystack |
| **Professional daily** | Work + docs + moderate research | Professional vs Ultimate | Cannibalisation check |
| **Research-heavy** | SWI-REG class prompts daily | Power vs Flex | Credit exhaustion vs Flex bill |
| **Voice-heavy** | Listen/TTS (once metered) | Power / Flex | Margin risk |
| **Extreme / abuse** | Max concurrency, deep research loops | Flex with cap vs without | **Must fail safe** (pause at cap) |

Include **payment failure** and **partial month upgrade/downgrade** cases in v2 of the model.

---

## 8. Programme sequence (authoritative)

| Step | Activity | Owner | Exit criteria |
|------|----------|-------|---------------|
| **0** | Close [SARAH-COST-ACCEPT-01](./SARAH-COST-ACCEPT-01_REVIEW.md) | Spencer UAT + Cursor | Matrix §7 signed; `usageTurn` samples stored |
| **1** | **This document** — audit + architecture | Cursor / Astra | PO accepts principles & gaps list |
| **2** | Fill §4.2 evidence + §5.2 numbers | Cursor + Spencer staging | At least 5 prompt classes with COGS rows |
| **3** | Commercial review | Spencer | Approved allowances, access fee band, margin % |
| **4** | Implementation programme (separate brief) | Cursor | SKUs, Paystack, enforce, UX — **only after step 3** |

**Explicitly out of scope until step 4:** `catalogueService.js`, Paystack products, production `enforce`, marketing copy on live site.

---

## 9. Open decisions log

| ID | Decision | Status |
|----|----------|--------|
| CD-01 | Hybrid Flex vs pure PAYG | **Decided: hybrid** (access + usage) |
| CD-02 | Access fee amount | **Open** — evidence first |
| CD-03 | Flex margin formula | **Open** |
| CD-04 | Professional vs Power numeric allowances | **Open** — §5.2 |
| CD-05 | Voice metering design | **Open** — §3.2 GAP |
| CD-06 | Wallet vs RS06 credit packs for Flex | **Open** — prefer ZAR wallet |
| CD-07 | Whether Flex users get `dailyChats` cap | **Open** |

---

## 10. Related documents

- [SARAH-COST-00](./SARAH-COST-00_CREDIT_CONSUMPTION_AUDIT.md) — why Flex cannot reuse credits alone  
- [SARAH-COST-01](./SARAH-COST-01_PER_TURN_USAGE_INSTRUMENTATION.md) — `usageTurn` schema  
- [SARAH-COST-ACCEPT-01](./SARAH-COST-ACCEPT-01_REVIEW.md) — gate before commercial numbers  
- [SARAH-COST-03_TO_06](./SARAH-COST-03_TO_06_IMPLEMENTATION.md) — optimisation context for allowances  
- [SWI-WEB-00 regression catalogue](./SWI-WEB-00_REGRESSION_CATALOGUE.md) — prompt suite for evidence  

---

## 11. Implementation-side confirmation (Cursor)

- **Commercial model** (this document) is **decoupled** from **technical readiness** (COST acceptance + metering gaps).  
- **Hybrid Sarah Flex** is recorded as the working direction without locking fees or rates.  
- **R599 / R899** are held as proposed prices; **catalogue untouched**.  
- Next concrete work after COST acceptance: populate **§4.2** from real `usageTurn` captures; then commercial sign-off on **§5.2** and **§6**.

*End of SARAH-COMMERCIAL-01 programme baseline.*