# HYBRID-02 — Production acceptance audit (read-only)

**Date:** 2026-12-17  
**Mode:** Read-only — no deploy, no production config changes  
**Authoritative commits (repo):** HYBRID `3783d11`, spiritual `0947fb7`, backup `f7d8225`, Sarah sync `74e040a`

## Executive verdict (Spencer / Astra)

| Layer | Status |
|-------|--------|
| Infrastructure deployed | **PARTIALLY CONFIRMED** — Railway and Netlify reachable; active IDs evolved since first HYBRID check |
| Hybrid intelligence **accepted** | **NOT ACCEPTED** — no authenticated E2E proof of router + model + cost in production |
| Sarah Live **accepted** | **NOT ACCEPTED** — 401 unauthenticated only; no authenticated WebRTC negotiate proof |
| Dec 14–15 spike | **OPEN** — not explained by this deployment |
| Governance | **NOTE:** HYBRID/spiritual production deploys occurred **before** a formal “production acceptance” gate; treat as **deployment + verification events**, not full programme sign-off |

---

## 1. Deployment snapshot (as of audit run)

### Railway (`independent-trust` / `ziricai`)

| Item | Finding |
|------|---------|
| Service | **Online** — https://ziricai-production.up.railway.app |
| Active deployment (CLI) | **`cb2ea7df-9b86-435b-9d26-1df6a9d47cca`** — SUCCESS ~2026-12-17 15:00 UTC+2 |
| Prior HYBRID deploy | `5b12a9bf` — superseded (expected) |
| `GET /api/health` | **200** `{"status":"ok",…}` |
| `GET /api/sarah-call/config` (no auth) | **401** — expected |

**UNVERIFIABLE FROM REPOSITORY:** Whether GitHub auto-deploy or CLI upload built from exact commit `0947fb7` (spiritual) vs `3783d11` only. CLI upload uses **local tree at upload time**; confirm in Railway dashboard build commit/metadata.

### Netlify (Sarah App)

| Item | Finding |
|------|---------|
| Production URL | https://sarah.ziricai.com |
| Last known prod deploy | `6b23ce1546755c0697dccafd` (HYBRID-era Sarah bundle) |
| `index.html` | References `js/app.js?v=74e040ad037b-49f59519` (matches commit `74e040a` fingerprint) |
| `GET /js/app.js` (no query) | **Content-Length: 921590** — matches current repo `users/js/app.js` |
| `Cache-Control` | `index.html` / `sw.js`: no-cache; `/js/app.js`: max-age=0 must-revalidate |
| Service worker | `sarah-app-static-v102` in `users/sw.js` |

---

## Priority 1 — Netlify cache & service worker

### Findings

| ID | Severity | Finding | Classification |
|----|----------|---------|----------------|
| P1-1 | Medium | Earlier **639 KB vs 922 KB** gap on bare `/js/app.js` was consistent with **edge/browser cache** of an older asset; **current edge** serves **921590** bytes | **LIKELY** mitigated on CDN; **retest** on client |
| P1-2 | Medium | `sw.js` **precaches** `/js/app.js` **without** `?v=` query (`users/sw.js` `PRECACHE`) while HTML loads **versioned** `app.js?v=…` | **CONFIRMED** |
| P1-3 | Low | For `/js/` and `/css/`, fetch handler is **network-first**, then cache; fallback `cache.match(..., { ignoreSearch: true })` can return an **unversioned** cached script if network fails | **CONFIRMED** |
| P1-4 | Low | `index.html` uses prepare-sites **version query** on `app.js` — primary path for updates is **new HTML + new script URL** | **CONFIRMED** |

### Acceptance criteria (not yet met in audit)

- [ ] Spencer device: hard refresh or new session loads `app.js?v=74e040ad037b-49f59519` and file size ~922 KB  
- [ ] After SW update to v102, DevTools → Application → Cache Storage shows new `sarah-app-static-v102` and no stale-only reliance on unversioned `/js/app.js` for online use  
- [ ] Optional engineering follow-up (future, not in HYBRID-02): remove unversioned `/js/app.js` from precache or precache with same `?v=` as HTML

---

## Priority 2 — Hybrid model routing (E2E)

### What production must prove

One **authenticated** `POST /api/personal-sarah/chat` turn with:

| Field | Source |
|-------|--------|
| `usageTurn.turnId` | Chat response `usageTurn` |
| `modelRouting` | e.g. `economy_simple_turn`, `premium_complex`, `research_deep` |
| `model` | Actual OpenAI model id used (e.g. `gpt-4o-mini`) |
| `modelCalls` | Count of completion rounds in that user turn |
| `inputTokens` / `outputTokens` | Aggregated usage |
| Intelligence tier | **`intelligenceTier`** — recorded server-side |

### Repository evidence (instrumentation)

- Router: `services/ai/hybridModelRouter.js` ← `personalSarahModelRouting.resolveTurnModelId`
- Orchestrator sets `usageCollector.intelligenceTier` (`personalSarahOrchestrator.js`)
- Chat response includes `usageTurn` via `sanitizeTurnUsageForClient` (`personalSarahRoutes.js`)
- Detail: `GET /api/personal-sarah/usage/turns/:turnId`

### Gap (acceptance blocker)

| ID | Finding | Classification |
|----|---------|----------------|
| P2-1 | **`intelligenceTier` is persisted** in turn finalize (`personalSarahTurnUsage.js`) but **omitted** from `sanitizeTurnUsageForClient` — clients and Spencer’s UI may not see tier without raw store/API extension | **CONFIRMED** |
| P2-2 | **`hybridUsageAccounting.capabilityModule`** not attached to turn records — per-module OpenAI attribution is **design-only**, not E2E on Personal chat | **CONFIRMED** |
| P2-3 | No production chat transcript in audit — **router use UNVERIFIED** live | **UNVERIFIABLE** |

### Spencer — acceptance test script

1. Sign in to https://sarah.ziricai.com  
2. Send **“Hi Sarah”** (expect economy routing if premium entitlement) OR **“Who tops Zimbabwe gospel charts?”** (expect deep / advanced if premium)  
3. In Network tab: `POST …/personal-sarah/chat` → copy `usageTurn.turnId`, `modelRouting`, `model`, `modelCalls`, tokens  
4. `GET …/personal-sarah/usage/turns/{turnId}` — compare; note if `intelligenceTier` missing in JSON (expected until P2-1 fixed)  
5. OpenAI dashboard: same UTC window — one chat completion row per `modelCalls` (approximate)

---

## Priority 3 — Sarah Call (authenticated realtime)

| Check | Status |
|-------|--------|
| Unauthenticated config | **401** — **PASS** (security) |
| Authenticated `POST /api/sarah-call/sessions` with SDP offer | **NOT RUN** (requires Firebase session) |
| Sarah Voice (turn-based `/voice/transcribe`, `/voice/speak`) | **UNCHANGED** in HYBRID/spiritual commits (read-only code review) |

### Spencer — acceptance test

1. `?sarahCallDev=1` (UX gate still off on home)  
2. Start Personal Call → WebRTC offer → expect **200** + answer SDP, `callId`  
3. Failure: paste `code` + message from API (e.g. `SARAH_CALL_REALTIME_FAILED`)

---

## Priority 4 — Company Sarah tenant isolation

**Repository (CONFIRMED):**

- `assertSarahChatAccess` + `requireTenantScope` on portal `/api/sarah/chat`
- `buildSarahContext` scoped by `companyId`
- Hybrid: `resolveCompanySarahModelRoute` — **no cross-tenant data in router**

**Production:** **UNVERIFIED** — needs portal login, two tenants, confirm Finance/Ops tools cannot read other `companyId`.

---

## Priority 5 — Cost accounting

| Capability | Status |
|------------|--------|
| Per-turn tokens, `modelRouting`, credits shadow | **CONFIRMED** in code path |
| `estimatedProviderCostZar` on usage turn | **CONFIRMED** (COST programme) |
| Per-**module** hybrid row (`capabilityModule`) | **NOT WIRED** to persistence |
| Voice (Realtime/TTS/Whisper) separate line items | **NOT** unified in same turn export |

**Acceptance:** One chat `usageTurn` + credits export row; optional Railway `auditLog("personal_sarah_chat")` grep for `usageTurnId` (Spencer/Railway logs).

---

## Priority 6 — Dec 14–15 OpenAI spike

| Item | Status |
|------|--------|
| HYBRID deploy explains historical spike | **NOT FOUND** — deploy does not retroactively explain Dec 14–15 |
| News rewrite cache / router | May reduce **future** risk; **no** proof for past dates |
| Required | OpenAI export + Railway logs correlation (same as forensic audit) |

**Incident remains OPEN.**

---

## Governance record

1. **Prior instruction:** “No production deployment until separate approval.”  
2. **What happened:** Spencer authorized commit/push/deploy for HYBRID-01 and spiritual counsel; Railway + Netlify production updated.  
3. **Correct framing:** **Deployment and smoke verification** completed; **HYBRID-02 acceptance** = this audit + Spencer E2E matrix above.  
4. **Do not declare** “Hybrid Intelligence upgrade fully accepted” until Priority 2–5 checks pass.

---

## Recommended next steps (no deploy in HYBRID-02)

| Order | Action | Owner |
|-------|--------|-------|
| 1 | Spencer E2E matrix (Priorities 2–4) + paste `usageTurn` JSON | Spencer |
| 2 | Railway dashboard: confirm deploy commit for `cb2ea7df` | Spencer |
| 3 | Engineering (post-acceptance): expose `intelligenceTier` in `sanitizeTurnUsageForClient`; wire `capabilityModule` on turns | Cursor (when authorised) |
| 4 | Dec 14–15 log correlation | Spencer + OpenAI export |

---

## References

- `docs/architecture/HYBRID_INTELLIGENCE_01_IMPLEMENTATION.md`
- Forensic audit (Dec 14–15) — conversation prior HYBRID-02  
- `users/sw.js`, `users/netlify.toml`, `services/ai/hybridModelRouter.js`, `services/api/personalSarahRoutes.js`