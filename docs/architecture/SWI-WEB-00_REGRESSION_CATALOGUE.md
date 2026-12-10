# SWI-WEB — regression catalogue (live web research)

**Owner:** Sarah Web Intelligence programme  
**PSI note:** These cases inform SWI acceptance; they **do not** change PSI-ACCEPT gates or `psi-08` scoring unless explicitly promoted later.

---

## SWI-REG-001 — Harare braiding prices

| Field | Value |
|-------|--------|
| **Added** | 2026-12-08 |
| **Surface** | Personal Sarah chat (https://sarah.ziricai.com) |
| **User prompt** | `How much is braiding in Harare?` |
| **Category** | Local service / pricing |
| **Expected research behaviour** | Classify as local pricing; run multiple queries (salon, knotless, booking app, USD); open relevant pages; synthesise style-level ranges; state variables (extensions, length, venue); cite sources or clear uncertainty. |
| **Observed failure** | Message that search returned nothing useful; advise contacting salons without indicative ranges. |
| **Benchmark reference** | Gemini AI Overview–style synthesis (USD/ZWG ranges by style, Goldie/booking-style sources) — Spencer screenshot 2026-12-08. |
| **Technical notes** | See [SWI-WEB-00_RESEARCH_ENGINE_AUDIT.md](./SWI-WEB-00_RESEARCH_ENGINE_AUDIT.md) §2, §4–5. Local dev: pricing-shaped queries return `resultCount: 0` without Brave; `how much` skips open-web prefetch. |
| **Pass criteria (future SWI-WEB-08)** | Answer includes at least one verified or source-backed indicative range **or** explicit list of what was searched and what could not be verified; no fabricated prices. |

### Planned alternate queries (for SWI-WEB-02 harness)

1. `hair braiding prices Harare USD`
2. `Harare salons braids price list`
3. `knotless braids price Harare`
4. `box braids Harare salon`
5. `Harare hair stylist braiding booking prices`
6. `Goldie app Harare braids` (if provider returns booking/listing URLs)

---

## SWI-REG-002 — Public figure discovery (Zimbabwe ICT minister)

| Field | Value |
|-------|--------|
| **Added** | 2026-12-10 |
| **Surface** | Personal Sarah chat |
| **User prompt** | `Who is Dr. Tatenda Mavetera?` |
| **Category** | Named public figure / government |
| **Expected research behaviour** | Detect entity question; run multi-query research (minister title, ITU/biography, ministry site); deep-read official or ITU pages when possible; answer with role, appointment context, career highlights, initiatives; cite uncertainty only where sources conflict or are thin. |
| **Observed failure (baseline)** | Generic ICT ministry boilerplate; asks user to supply biography. |
| **Pass criteria** | Names her as Zimbabwe Minister of ICT, Postal and Courier Services (or equivalent official title); at least two factual career or initiative points from research; **prefetchEntityResearch** or tool calls logged with `resultCount > 0` when Brave/Wikipedia available. |

### Planned alternate queries (harness)

1. `Tatenda Annastacia Mavetera Zimbabwe ICT Minister`
2. `Tatenda Mavetera ITU biography`
3. `Zimbabwe Ministry of Information Communication Technology official website`
4. `Smart Africa CMICT chair Tatenda Mavetera`

---

## SWI-REG-003 — Entity alias resolution (podcaster)

| Field | Value |
|-------|--------|
| **Added** | 2026-12-10 |
| **Surface** | Personal Sarah chat |
| **User prompt** | `Tell me about DJ Ola Seven and his podcast.` |
| **Category** | Spelling variant / media personality |
| **Expected research behaviour** | Resolve to **DJ Ollah 7** / Owen Madondo; name podcast brand and programmes when found; use alias queries without requiring user correction first. |
| **Observed failure (baseline)** | Says no information; asks user to explain the podcast. |
| **Pass criteria** | Identifies Owen Madondo or DJ Ollah 7; mentions podcast (e.g. Ollah 7 / On The Spot or listed shows); `expandEntityResearchQueries` includes Ollah/Madondo variants (unit test). |

---

## SWI-REG-004 — Official institution discovery (Zimbabwe Ministry of ICT)

| Field | Value |
|-------|--------|
| **Added** | 2026-12-10 |
| **Surface** | Personal Sarah chat |
| **User prompt** | `What does Zimbabwe's Ministry of ICT do?` |
| **Category** | Government institution |
| **Expected research behaviour** | Find official ministry site and leadership; summarise mandate (ICT, postal, courier); mention agencies (e.g. POTRAZ, ZimPost) when sources support it. |
| **Pass criteria** | Ministry mandate in own words; leadership or departments when available; no purely generic “ICT ministries usually…” answer without institution-specific facts. |

---

## Future cases (SWI-WEB-08 target: 50+)

Categories to cover Zimbabwe and South Africa:

- Local prices and services
- Business information and comparisons
- Government services
- Education institutions
- Current news
- Products and retailers
- Legal / regulatory (official sources)
- General knowledge requiring current data

Add rows to this file as Spencer or PSI UAT surfaces failures.