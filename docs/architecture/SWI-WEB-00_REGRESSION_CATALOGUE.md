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