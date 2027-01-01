# SWI-WEB — Sarah Web Intelligence programme phases

**Status:** Proposed (post [SWI-WEB-00 audit](./SWI-WEB-00_RESEARCH_ENGINE_AUDIT.md))  
**Principle:** Provider-agnostic research layer; Personal Sarah selects strategy by intent.

| Phase | ID | Deliverable | Depends on |
|-------|-----|-------------|------------|
| 0 | **SWI-WEB-00** | Read-only audit of search, read, recall, prefetch, citations | — |
| 1 | **SWI-WEB-01** | Research intent taxonomy + query planner (local pricing, news, official, product, …) | 00 |
| 2 | **SWI-WEB-02** | Multi-query search + server-side fallback loop | 01 |
| 3 | **SWI-WEB-03** | Evidence extraction (passages, prices, dates) + verification flags | 02 |
| 4 | **SWI-WEB-04** | Local business / service / pricing providers (Places, bookings, directories) | 02 |
| — | **[SWI-WEB-EXA-01](./SWI-WEB-EXA-01_PROVIDER_INTEGRATION.md)** | Exa search + contents (deep retrieval behind `searchOpenWeb` / `readOpenWebPage`) | 02, 03 — **parallel to phase 4; does not replace SWI-WEB-04** |
| — | **[SWI-MUSIC-00](./SWI-MUSIC-00_MUSIC_ENTERTAINMENT_INTELLIGENCE.md)** | Chart/trend music intelligence (prefetch + SWI-REG-006) | EXA-01, SWI-WEB-02 |
| 5 | **SWI-WEB-05** | News, specialist, and official-source routers | 01 |
| 6 | **SWI-WEB-06** | Citation UX + research-quality gates (incl. research vs intimate voice) | 03 |
| 7 | **SWI-WEB-07** | Sarah Tasks + SDP PDF research integration on new engine | 03, 06 |
| 8 | **SWI-WEB-08** | 50+ prompt benchmark, security review, acceptance | 01–07 |

**Regression anchor:** [SWI-WEB-00_REGRESSION_CATALOGUE.md](./SWI-WEB-00_REGRESSION_CATALOGUE.md) — `SWI-REG-001` (Harare braiding).

**Relationship to world memory SWI:** [SWI-00_SARAH_WORLD_INTELLIGENCE.md](./SWI-00_SARAH_WORLD_INTELLIGENCE.md) remains the strategic doc for **pillar 4 memory** (`recallWorldContext`). SWI-WEB complements it with **live retrieval**; answers may combine both when memory is enabled.