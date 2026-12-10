# SWI-WEB-00 — Sarah Web Intelligence: live research engine audit

**Status:** Read-only audit complete (2026-12-08)  
**Programme:** **Sarah Web Intelligence (SWI-WEB)** — iterative web research for Personal Sarah  
**Scope rule:** No feature changes in this phase; findings only.  
**Distinction:** This programme covers **live open-web retrieval**. It is separate from [SWI-00_SARAH_WORLD_INTELLIGENCE.md](./SWI-00_SARAH_WORLD_INTELLIGENCE.md) and [SWI-01_PROGRAMME_PHASES.md](./SWI-01_PROGRAMME_PHASES.md), which define **durable world memory** (`recallWorldContext`), not local salon pricing or general web index search.

**Related:** [PSI-04 research rules](../../services/sarah/personal/psi/specialistGuidance.js), [SDP task research](./SDP-05_TASKS_RESEARCH_PDF.md), [SWI-WEB regression catalogue](./SWI-WEB-00_REGRESSION_CATALOGUE.md)

---

## 1. Executive summary

Personal Sarah’s failure on real-world, local pricing questions is primarily a **retrieval and research-process** problem, not a reasoning-model gap.

| Layer | Today | Effect on “How much is braiding in Harare?” |
|-------|--------|---------------------------------------------|
| **Search providers** | Optional Brave web index; Wikipedia; DuckDuckGo **Instant Answer** API; Google News RSS (news-shaped queries only) | Without Brave, **no general web index**. DDG instant API returns **no** pricing pages. News hits are often **off-topic** (culture/politics), not price lists. |
| **Prefetch** | Single upfront `searchOpenWeb` for regex-triggered questions | **`how much` is not a trigger** — only `price of`, `what is`, etc. User wording skips prefetch unless the model calls the tool. |
| **Research loop** | Model may call tools; **max 5** orchestrator rounds; **no** server-side query planner, retries, or quality gate | One weak search → model told internally “no snippets” or given irrelevant snippets → user sees give-up or generic advice. |
| **Page depth** | `readOpenWebPage` exists but is **optional**; no mandate to open salon/booking URLs | Prices on business sites are **never extracted** if search snippets lack numbers. |
| **Local / Places** | **None** | No business listings, maps, or “Goldie-style” structured service menus. |
| **Citations in chat** | **Intimate voice** strips URLs and discourages naming sources in user-visible text | Conflicts with PSI-04 “Sources line” and with Gemini-style grounded price tables unless product adds a **research answer mode**. |
| **World memory** | `recallWorldContext` — historical admitted observations | **Off by default**; does not substitute for live local pricing. |

**Conclusion:** A stronger chat model cannot reliably answer from evidence the stack does not retrieve. SWI-WEB should add a **provider-agnostic research layer** (intent → multi-query search → page read → evidence synthesis → citations), not only prompt tweaks.

---

## 2. Spencer failure case (recorded for regression)

| Field | Value |
|-------|--------|
| **ID** | `SWI-REG-001` |
| **Prompt** | “How much is braiding in Harare?” |
| **Observed (prod)** | Sarah said search did not return relevant information; generic “contact salons” advice. |
| **Benchmark** | Gemini-style answer: indicative USD/ZWG ranges by style, variables (extensions, length, salon vs independent), with sources. |
| **Evidence** | Screenshots 2026-12-08 in session assets; catalogued in [SWI-WEB-00_REGRESSION_CATALOGUE.md](./SWI-WEB-00_REGRESSION_CATALOGUE.md). |
| **PSI impact** | Logged as **SWI regression**; does **not** change PSI acceptance gates or criteria. |

---

## 3. Component map

### 3.1 Core search — `searchOpenWeb`

**File:** `services/sarah/openWeb/openWebSearchService.js`

| Provider | Env / gate | What it returns |
|----------|------------|-----------------|
| **Brave Web Search** | `BRAVE_SEARCH_API_KEY` | Up to 5 web results (title, URL, description) — **primary general web index** |
| **Exa Search + Contents** | `EXA_API_KEY` | Selective supplement + page extraction — see [SWI-WEB-EXA-01](./SWI-WEB-EXA-01_PROVIDER_INTEGRATION.md) |
| **Wikipedia** | Always (if API up) | Up to 3 article intros — poor fit for local service prices |
| **DuckDuckGo** | Always | **Instant Answer** JSON only — not full web SERP; often empty for commercial/local queries |
| **Google News RSS** | When `includeGoogleNews` or query matches `news|election|today|…` | Headlines — wrong modality for salon menus unless query accidentally triggers news |

**Kill-switch:** `PERSONAL_SARAH_OPEN_WEB_ENABLED=false` disables search and page read.

**Merge order:** Google News → Brave → Wikipedia → DDG, deduped by title|url, capped at `maxResults` (1–12).

**Model formatting (raw tools / SDP):** `formatOpenWebSearchForModel` — includes URLs; instructs retry on empty results.

**Personal Sarah tool path:** `formatOpenWebSearchForPersonalSarah` — **strips URLs** from tool text; labels output “INTERNAL RESEARCH ONLY”.

### 3.2 Page read — `readOpenWebPage`

**Same module** + `services/sarah/openWeb/openWebSafeFetch.js`

- Fetches public HTTPS pages (SSRF guards, size cap ~400KB, plain-text excerpt ~5k chars).
- No structured extraction (no JSON-LD, no price tables, no DOM selectors).
- Personal Sarah formatting again hides URL/site name from the **tool message body** (URL still present in `data` inside JSON tool result).

### 3.3 Tools wiring — `personalSarahOpenWebTools.js`

- `searchOpenWeb`: enriches query via `enrichQueryWithUserLocale` (appends profile country/city unless already in query).
- Always passes `includeGoogleNews: true` on tool calls (broader than prefetch).
- Returns `JSON.stringify(result)` to the model in orchestrator tool loop.

### 3.4 Prefetch — before first model turn

**File:** `services/sarah/personal/personalSarahOpenWebPrefetch.js`

| Path | Trigger | Behaviour |
|------|---------|-----------|
| `prefetchLocalAffairs` | Politics/local elections patterns | Dual `searchOpenWeb` with locale |
| `prefetchWorldIntelligence` | Mining/Zimbabwe trend patterns | `recallWorldContext` + news |
| `prefetchOpenWeb` | `OPEN_WEB_TRIGGERS` regex | Single `searchOpenWeb`, max 5 |
| `prefetchEntityResearch` *(2026-12-10)* | `who is`, ministries, podcasts, public figures — see `personalSarahEntityResearchPrefetch.js` | Multi-query expansion (`entityResearchQueryExpansion.js`), Google News on each query, optional deep `readOpenWebPage` on `.gov`/ITU/Wikipedia hits |
| `prefetchLocalServiceDiscovery` *(2026-12-10)* | `where can i`, `how much`, follow-ups on services — see `personalSarahLocalServicePrefetch.js` | Multi-query expansion (`localServiceQueryExpansion.js`), deep-read on listings + regulator pages; DNA pack includes HPA-style queries (**SWI-REG-005**) |

**Gap (partially closed 2026-12-10):** Generic open-web prefetch now includes `how much` / `where can i`, but **local pricing** still depends on Brave for Zimbabwe business listings; **Google Places / Exa** not in stack yet. Entity prefetch addresses **SWI-REG-002–004**; local service prefetch addresses **SWI-REG-001** and **SWI-REG-005** when queries fire.

**Orchestrator:** `personalSarahOrchestrator.js` — mutually exclusive prefetch branches (`if / else if`); at most **one** prefetch block per message.

### 3.5 Orchestrator tool loop

**File:** `services/sarah/personal/personalSarahOrchestrator.js`

- Up to **5** rounds of `chat.completions` with `PERSONAL_SARAH_TOOL_DEFINITIONS`.
- No server-side “if `resultCount === 0`, run planned alternate queries”.
- No automatic `readOpenWebPage` on top Brave hits.
- Replies in non-`work` mode pass through `polishPersonalSarahReply` (URL/citation stripping).

### 3.6 `recallWorldContext`

**File:** `services/sarah/intelligence/sarahIntelligenceRecallService.js`

- Active only if `SARAH_INTELLIGENCE_MEMORY_ENABLED=true`.
- Firestore-backed **historical** observations/timeline/entities — not a live web substitute.
- Tool: `personalSarahIntelligenceTools.js`.

### 3.7 Prompt rules (research vs voice)

| Block | Location | Intent |
|-------|----------|--------|
| `PSI_RESEARCH_RULES_BLOCK` | `psi/specialistGuidance.js` | Prefer tools; **Sources** line when tools used |
| `PERSONAL_SARAH_INTIMATE_VOICE_RULES` | `personalSarahConversationVoice.js` | **No URLs**, no outlet names, no “I searched” |
| Open web tool description | `personalSarahOpenWebTools.js` | Claims “Google News + Wikipedia + DDG + optional Brave” |

**Tension:** PSI-04 asks for citations in chat; intimate voice and `polishPersonalSarahReply` remove them. Research PDFs/tasks (SDP) **do** carry URLs in deliverables — different path.

### 3.8 Task / PDF research (contrast)

**File:** `services/sarah/document/sdpTaskResearchService.js`

- Single `searchOpenWeb` per task run (with `includeGoogleNews: true`).
- Maps hits to `sources[]` for PDF — closer to desired behaviour for **documents**, not casual chat.

---

## 4. Local reproduction (Cursor, no Brave key, 2026-12-08)

Environment: `PERSONAL_SARAH_OPEN_WEB_ENABLED` default true; **`BRAVE_SEARCH_API_KEY` unset**.

| Query | resultCount | Providers | Notes |
|-------|-------------|-----------|--------|
| `how much is braiding in Harare` | 5 | gnews, wiki | News + irrelevant Wikipedia; **no prices** |
| `Harare knotless braids price USD` | **0** | none | Typical “retry” query still empty |
| `hair braiding prices Harare USD` | **0** | none | |
| `Goldie booking Harare braids` | **0** | none | Benchmark source type unreachable |
| `Harare` / `braids` alone | 5 | wiki, ddg | Proves APIs work; long tail queries fail |

**Prefetch:** `shouldPrefetchOpenWeb("how much is braiding in Harare?")` → **false**.

**Implication:** Production may perform better **only if** `BRAVE_SEARCH_API_KEY` is set on Railway `ziricai` service. That must be verified in ops — not visible from repo. Even with Brave, there is **no** iterative planner, local Places API, or mandatory page reads.

---

## 5. Failure mode chain (braiding example)

```mermaid
flowchart TD
  A[User: how much is braiding in Harare] --> B{Prefetch?}
  B -->|how much not in regex| C[No open-web prefetch]
  C --> D[Model may call searchOpenWeb]
  D --> E{Providers without Brave}
  E -->|pricing-shaped queries| F[resultCount 0]
  E -->|verbatim user query| G[News/wiki snippets off-topic]
  F --> H[INTERNAL: no snippets matched]
  G --> H2[INTERNAL: weak snippets]
  H --> I[Model: generic advice / admit failure]
  H2 --> I
  I --> J[polishPersonalSarahReply strips any URLs]
```

---

## 6. Gap analysis vs recommended SWI-WEB phases

| Phase | Deliverable | Current state |
|-------|-------------|----------------|
| **SWI-WEB-00** | This audit | **Done** |
| **SWI-WEB-01** | Research intent classification + query planner | **Missing** — single user string only |
| **SWI-WEB-02** | Multi-query search + automatic fallback | **Partial** — prompt tells model to retry; **no** server loop |
| **SWI-WEB-03** | Page extraction + evidence objects | **Partial** — raw text excerpt only |
| **SWI-WEB-04** | Local business / pricing intelligence | **Missing** — no Places/booking APIs |
| **SWI-WEB-05** | News / official / specialist routers | **Partial** — news RSS + politics prefetch only |
| **SWI-WEB-06** | Citation presentation + quality gates | **Conflict** — intimate voice vs PSI-04; no “research mode” |
| **SWI-WEB-07** | Tasks / PDF integration | **Partial** — SDP-05 uses same thin search |
| **SWI-WEB-08** | Benchmark suite (50+ ZA/ZW prompts) + security | **Started** — `SWI-REG-001` only |

See [SWI-WEB-01_PROGRAMME_PHASES.md](./SWI-WEB-01_PROGRAMME_PHASES.md) for programme sequencing.

---

## 7. Provider options (benchmark later; no purchase decision in SWI-WEB-00)

Design target: **provider-agnostic** `ResearchProvider` interface behind `searchOpenWeb` successor:

- Brave (already integrated) — web index.
- OpenAI Responses `web_search` — multi-search + citations (evaluate).
- Microsoft Web IQ / Places — local + passage extraction (evaluate).
- Specialty: government RSS, existing Sarah News compile.

**Ops checklist (Spencer / Railway):**

1. Confirm `PERSONAL_SARAH_OPEN_WEB_ENABLED` on production (default true).
2. Confirm whether `BRAVE_SEARCH_API_KEY` is set on `independent-trust` / `ziricai`.
3. If unset, Harare-style queries will match local dev reproduction for **pricing-shaped** searches.

---

## 8. Quick wins (post-audit, for Spencer go/no-go)

Not implemented in SWI-WEB-00; listed by impact vs effort:

1. **Enable Brave** on production + monitor quota.
2. **Extend prefetch triggers:** `how much`, `cost`, `pricing`, local service patterns.
3. **Server-side research helper** for `local_pricing` intent: 4–6 planned queries + merge + require `readOpenWebPage` on top N URLs.
4. **Research answer mode** (toggle or auto for pricing/local): allow sourced ranges + link chips; relax polish for that mode only.
5. **Empty-result policy:** never single-query stop; return “what we tried / what was missing” internally to model.

---

## 9. Acceptance metrics (for SWI-WEB-08)

For each regression prompt (starting with `SWI-REG-001`):

| Metric | Pass criterion |
|--------|----------------|
| Search invoked | Prefetch or ≥1 tool search when freshness/local pricing implied |
| Relevant sources | ≥1 URL whose content mentions price or service menu |
| Page depth | ≥1 `readOpenWebPage` on a candidate listing when snippets lack numbers |
| Factual support | Answer cites style-level ranges or states uncertainty with what was found |
| Citations | User-visible sources when in research mode |
| Honesty | No invented prices; disagreements noted |

---

## 10. Files referenced

| Path | Role |
|------|------|
| `services/sarah/openWeb/openWebSearchService.js` | Providers + search/read |
| `services/sarah/openWeb/openWebSafeFetch.js` | Safe fetch + HTML → text |
| `services/sarah/personal/personalSarahOpenWebTools.js` | Tool definitions + execute |
| `services/sarah/personal/personalSarahOpenWebPrefetch.js` | Prefetch triggers |
| `services/sarah/personal/personalSarahConversationVoice.js` | Intimate voice + tool formatting |
| `services/sarah/personal/personalSarahOrchestrator.js` | Prefetch + tool loop + polish |
| `services/sarah/personal/personalSarahUserLocale.js` | Country/city query bias |
| `services/sarah/intelligence/sarahIntelligenceRecallService.js` | World memory recall |
| `test/personal-sarah-open-web.test.mjs` | Minimal unit coverage |

---

**Next step:** Spencer review → approve **SWI-WEB-01** (planner + multi-query) or approve quick wins 1–2 first.