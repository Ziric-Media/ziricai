# SWI-MUSIC — Music & entertainment intelligence

**Status:** Phase 0 — chart-oriented prefetch (2026-12-11)  
**Depends on:** [SWI-WEB-EXA-01](./SWI-WEB-EXA-01_PROVIDER_INTEGRATION.md), Brave, `prefetchMusicIntelligence`  
**Not in scope yet:** Licensed Apple/Spotify chart APIs, weekly briefing product, SA/ZW radio airplay feeds.

## Problem

Users ask for **current** chart/trend intelligence. Generic web answers return **famous** artists without **platform-dated chart evidence** (see SWI-REG-006).

## Phase 0 deliverables

| Piece | Location |
|-------|----------|
| Intent detection | `musicIntelligenceQueryExpansion.js` |
| Multi-query prefetch | `personalSarahMusicIntelligencePrefetch.js` |
| Exa routing flag | `researchIntent: music_charts` |
| Regression | SWI-REG-006 in [catalogue](./SWI-WEB-00_REGRESSION_CATALOGUE.md) |

## Answer shape (target)

| Dimension | Report |
|-----------|--------|
| Artist | Name, genre |
| Trending song | Track title |
| Chart evidence | Platform, position, **as-of date** |
| Cross-platform | Apple vs YouTube vs gospel chart |
| Confidence | Strong / moderate / limited |
| Sources | Titles/dates in **Sources** line (PSI-04); URLs in research mode when enabled |

## Future phases

1. Dedicated chart-source allowlist and scrapers where ToS permits  
2. Weekly **Zimbabwe Music Industry Briefing** template  
3. Historical trend storage (separate from world memory SWI)  
4. Evaluate paid chart APIs before claiming definitive rankings