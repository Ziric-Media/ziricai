# SWI-WEB-EXA-01 — Exa research provider integration

**Status:** Implemented (server-side)  
**Programme:** Sarah Web Intelligence (SWI-WEB) — complements Brave; does **not** replace it.  
**Related:** [SWI-WEB-00 audit](./SWI-WEB-00_RESEARCH_ENGINE_AUDIT.md) · [SWI-WEB-01 phases](./SWI-WEB-01_PROGRAMME_PHASES.md) · **SWI-WEB-04** remains **Google Places / local business discovery** (separate future phase).

---

## Objective

Add [Exa](https://docs.exa.ai/) as a **selective** search and contents provider behind the existing `searchOpenWeb()` and `readOpenWebPage()` facades — one research engine, no duplicate orchestration.

## Architecture

| Module | Role |
|--------|------|
| `services/sarah/openWeb/openWebSearchService.js` | Public facade; Brave ∥ Wikipedia ∥ DDG ∥ News; optional Exa supplement |
| `services/sarah/openWeb/openWebResearchRouter.js` | When to call Exa; merge/dedupe; `readPageViaExa` |
| `services/sarah/openWeb/exaResearchProvider.js` | `POST /search`, `POST /contents`; auth, timeouts, errors |
| `services/sarah/openWeb/openWebSafeFetch.js` | SSRF URL validation (**required** before Exa contents) |

### Routing (Brave primary)

Exa search runs **only** when `EXA_API_KEY` is set and **not** disabled, and **any** of:

1. `preferDeepRetrieval: true` (entity / local-service prefetch)
2. `researchIntent: 'local_service'` or local/pricing query heuristics
3. `researchIntent: 'entity'` or entity-research heuristics
4. Primary web results **insufficient** (&lt; `minResults`, default 2)
5. Primary results **irrelevant** (e.g. pricing query without price tokens in snippets)

Brave runs **first** on every search; Exa **augments**, never replaces Brave.

### Page read

1. `assertSafePublicHttpsUrl(url)` (SSRF)
2. Exa `POST /contents` when configured
3. Fallback: existing `safeFetchText` + HTML → text

## Environment (Railway `ziricai`)

| Variable | Required | Default / notes |
|----------|----------|-----------------|
| `EXA_API_KEY` | For Exa | Server-only; never client/logs |
| `EXA_OPEN_WEB_ENABLED` | No | `false` disables Exa while key may remain set |
| `EXA_TIMEOUT_MS` | No | `14000` (max 25000) |
| `EXA_SEARCH_MAX_RESULTS` | No | `5` (max 8) |
| `BRAVE_SEARCH_API_KEY` | Recommended | Unchanged; Brave still primary index |
| `PERSONAL_SARAH_OPEN_WEB_ENABLED` | No | `true` — master open-web kill-switch |

## Cost, privacy, metering

- Exa `costDollars` / `requestId` returned on internal `providerUsage` array (search payload) and **info** logs with **truncated** query labels (≤48 chars).
- **Not** deducted from Sarah user credits in this phase.
- Selective invocation + capped `numResults` + text `maxCharacters` (~4500).

## Verification

```bash
npm run test:swi
```

Live smoke (manual, requires keys): SWI-REG-001/002/003/005 prompts on production Sarah after deploy approval.

## Regression catalogue

Supports pass criteria for:

- SWI-REG-001 Harare braiding
- SWI-REG-002 Mavetera
- SWI-REG-003 DJ Ollah 7
- SWI-REG-005 DNA Harare

Evidence quality still depends on index coverage; Exa improves **extraction**, not regulatory verification.