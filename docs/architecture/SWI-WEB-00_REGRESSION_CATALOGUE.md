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

## SWI-REG-005 — Local medical / diagnostic service discovery (DNA Harare)

| Field | Value |
|-------|--------|
| **Added** | 2026-12-10 |
| **Surface** | Personal Sarah chat |
| **User prompt** | `Where can I do DNA testing in Harare and how much does it cost?` (follow-up: `Which places in zim can offer those services?`) |
| **Category** | Sensitive local service / pricing / provider verification |
| **Expected research behaviour** | Classify as local service discovery; run multi-query prefetch (`prefetchLocalServiceDiscovery`) with provider + street + USD price queries; deep-read listings and **HPA / regulator** pages when DNA-related; name identifiable labs (e.g. DNA Hub Africa, Global DNA Zimbabwe, Expedite, Genetrack, Biotech Institute) with addresses and contact when found; quote **published prices with date** or mark unverified; explain collection-site vs testing-lab and court-admissible vs private tests. |
| **Observed failure (baseline)** | Vague “authorized centers” advice; broken phrase (“Zim's first registered DNA testing center known”); no addresses, prices, or contacts; tells user to call unspecified labs. |
| **Technical notes** | Same class as SWI-REG-001: `how much` / `where can` did not trigger open-web prefetch; no Places index; model answered without provider-level evidence. Fix: `personalSarahLocalServicePrefetch.js` + `localServiceQueryExpansion.js`. **Brave API key** still required for Zimbabwe business listings when Wikipedia/DDG empty. Log `prefetchLocalServiceDiscovery` in session actions for UAT. |
| **Pass criteria** | ≥2 **named** Harare (or national) providers with address or area + contact when available; ≥1 sourced price figure **with date or “as advertised on …”** OR explicit “price not found in sources”; regulatory caution when DNA; no fabricated provider names; tool/prefetch `resultCount > 0` when Brave configured. |

### Planned alternate queries (harness)

1. `DNA paternity testing Harare Zimbabwe address phone price USD`
2. `Global DNA Zimbabwe Harare paternity cost`
3. `Expedite DNA Zimbabwe Harare USD 200`
4. `DNA Hub Africa Nelson Mandela Avenue Harare`
5. `Genetrack Zimbabwe paternity test price`
6. `Zimbabwe Health Professions Authority DNA laboratory registration`
7. `Medical Laboratory Scientists Council Zimbabwe DNA collection site`

---

## SWI-REG-006 — Zimbabwe music chart intelligence

| Field | Value |
|-------|--------|
| **Added** | 2026-12-11 |
| **Surface** | Personal Sarah chat |
| **User prompts** | `overview of Zim music at the moment / who is trending`; `top the charts on streaming 2026`; `what about gospel in Zim` |
| **Category** | Music / entertainment — chart & trend intelligence |
| **Expected research behaviour** | Classify as **music chart intelligence** (not biography); `prefetchMusicIntelligence` with Apple Music / YouTube / gospel chart queries + Exa when routed; answer with **artist + song + platform + date/position**; separate gospel vs mainstream; cross-platform caveats; no fame-only lists without chart evidence. |
| **Observed failure (baseline)** | Generic Jah Prayzah / Winky D / Janet Manyowa “famous names”; Tyla drift into ZW answer; no chart positions or dates; Gemini benchmark with Hulengende, Jnr Spragga, Sane Wav, Mahendere gospel chart rows (Spencer 2026-12-11). |
| **Pass criteria** | ≥2 chart/industry sources cited with **dates**; ≥3 **current** artist–song pairs with platform; gospel thread uses gospel chart evidence; explicit uncertainty when sources disagree; `prefetchMusicIntelligence` logged with `resultCount > 0` when Brave/Exa return data. |

### Harness queries

1. `Who are the top trending Zimbabwean musicians this week?`
2. `Zimbabwe Apple Music chart songs today`
3. `YouTube trending music Zimbabwe`
4. `Trending Zimbabwean gospel artists chart`
5. `Holy Ten Hulengende Jnr Spragga Zimbabwe streaming chart 2026`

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