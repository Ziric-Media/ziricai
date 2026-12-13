# STATUS-01 — Seed content strategy (starter community)

**Programme:** Sarah Seed Community  
**Depends on:** [SEED-01 technical spec](../architecture/SEED-01_TECHNICAL_SPEC_STATUS_SEED_ACCOUNTS.md)  
**Status:** Content in `STATUS_STARTER_V1_SEED_LIBRARY.json` (SEED-03); add images under `docs/content/assets/seeds/` when ready  
**Owner:** Spencer (voice & positioning)

---

## Purpose

Define **who** the starter personas are (including official **ZiricAI**) and **how** their first posts should feel—not implement software.

---

## Volume targets

| Content type | Count |
|--------------|------:|
| Profiles | 11 (10 thematic + **ZiricAI** official) |
| Posts per profile | 5 |
| **Total posts** | **55** |
| Image-led posts | 30 |
| Text-only posts | 10 |
| Questions / discussion | 10 |

Rollout: stagger publishes (see SEED-01 §9.3); do not drop all 50 at once.

---

## Persona roster

| # | Display name | slug | Type | Primary themes |
|---|----------------|------|------|----------------|
| 1 | Business Spotlight | businessspotlight | Business | Entrepreneurship, SMB tips, opportunities |
| 2 | The Daily Buzz | thedailybuzz | Creator | Lifestyle, culture, light entertainment |
| 3 | Tech Africa | techafrica | Technology | AI, innovation, digital transformation |
| 4 | Education Connect | educationconnect | Organisation | Learning, skills, student advice |
| 5 | Community Matters | communitymatters | Community | Volunteering, impact stories |
| 6 | Explore Africa | exploreafrica | Travel | Destinations, culture, tourism |
| 7 | Wellness Living | wellnessliving | Wellness | Fitness, wellbeing, motivation |
| 8 | Entertainment Central | entertainmentcentral | Entertainment | Music, arts, events |
| 9 | The Growth Mindset | growthmindset | Creator | Leadership, entrepreneurship, mindset |
| 10 | Green Future Africa | greenfutureafrica | Organisation | Sustainability, environment |
| 11 | **ZiricAI** | ziricai (`@ziricaihq`) | Technology (official) | Sarah product, AI employees, official updates |

**Disclosure (all):** Fictional ZiricAI-managed starter profiles — label `Starter community profile` (SEED-01 §4.4).

---

## Voice guidelines

- Mix **informative**, **conversational**, **inspirational**, and **playful** — not ten corporate marketing accounts.
- Questions should invite comments (“What would you try first?”) without engagement bait.
- Business posts: showcase **ideas**, not fake checkout links, until commerce journeys are real.
- No impersonation of real NGOs, artists, or companies.
- Hashtags: light use (0–2 per post); Africa-forward but not stereotyped.

---

## Five posts per profile (template)

For each slug, plan:

| Slot | Suggested kind | Notes |
|------|----------------|-------|
| 1 | `announcement` + image | “We’re on Sarah” intro (not ad copy) |
| 2 | `post` + image | Thematic pillar post |
| 3 | `question` | Text or image optional |
| 4 | `post` + image | Story or tip |
| 5 | `post` | Text-only reflection or roundup |

Map slots to `contentKind` in SEED-03 JSON.

---

## Assets

- Store images under `users/assets/seeds/{slug}/` (or CDN) after licensing check.
- Prefer **original or licensed stock**; no scraped social images.
- Aspect ratios: match Status feed cards (reuse existing feed CSS).

---

## Next step

1. Spencer / content: draft 50 post bodies in spreadsheet or `STATUS_STARTER_V1_SEED_LIBRARY.json`.
2. Design: 10 avatars + 10 covers + 30 post images.
3. SEED-02: governance APIs live.
4. SEED-03: run `provision-status-starter-v1.mjs` + schedule.