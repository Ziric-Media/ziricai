# HYBRID-05 — Production functional acceptance

**Date:** 2026-12-17  
**Mode:** Controlled production verification — **no code/config/deploy changes in this pass**  
**Active Railway deployment:** `90508905-2a24-431f-9383-695f3348b090` (SUCCESS, CLI upload)  
**Git checkpoint (HYBRID-03):** `e9aa883` / branch tip `926ddf1`  
**Verdict:** **Not production-accepted** — deployment provenance resolved; live usage attribution tests **pending Spencer Firebase session**.

---

## 1. Deployment provenance (resolved)

### Question

Did untracked `services/sarah/news/*` files enter deployment `90508905`?

### Answer: **YES — required for the running image; NOT on GitHub**

| Source | `sarahNewsEditorialPolicy.js` | `sarahNewsPublicSanitize.js` | HYBRID-03 attribution |
|--------|------------------------------|------------------------------|------------------------|
| **Git `9bf510c` / `926ddf1` (GitHub)** | **Absent** | **Absent** | Present (`e9aa883`) |
| **Local disk at CLI upload** | Untracked, 6,208 bytes | Untracked, 1,568 bytes | Committed |
| **`.railwayignore`** | Not excluded → **uploaded** | Not excluded → **uploaded** | Uploaded |
| **Railway `90508905` (inference)** | **Present** (server boots with News stack) | **Present** | **Present** |

### Evidence chain

1. **Tracked imports without tracked files** — At `9bf510c`, multiple committed modules import the two missing paths:
   - `services/api/personalSarahRoutes.js` → `sarahNewsPublicSanitize.js`
   - `services/sarah/news/sarahNewsEditionService.js`, `sarahNewsArticleComposer.js`, `sarahNewsBreakingService.js`, `sarahNewsSlotPolicy.js` → `sarahNewsEditorialPolicy.js`
   - `git cat-file -e 9bf510c:services/sarah/news/sarahNewsPublicSanitize.js` → **fatal: not in tree**

2. **GitHub-triggered deploy fails without local-only files** — Deployment `fa140d74-f6c3-4958-b8a8-1b43d860e375` (**FAILED**, ~15:28 UTC+2) log:
   ```text
   ERR_MODULE_NOT_FOUND: Cannot find module '/app/services/sarah/news/sarahNewsPublicSanitize.js'
   imported from /app/services/api/personalSarahRoutes.js
   ```
   This is consistent with a **Git-only build at `926ddf1`** (no untracked news modules).

3. **Production traffic on successful CLI image** — `railway status` still reports **active deployment `90508905`**. Health `200`, Sarah mobile routes (`/api/personal-sarah/quota`, `/api/personal-sarah/voice/config`) observed in deployment logs after HYBRID-03 upload. Top-level import of `sarahNewsPublicSanitize.js` in `personalSarahRoutes.js` would **prevent process start** if that file were missing in the **running** image.

4. **CLI upload semantics** — `railway up` indexes the **working tree**, not `git archive`. Untracked files under `services/` are included unless `.railwayignore` matches (verified: both news files **would upload**).

### Purpose of the two local-only files (do not delete)

| File | Programme role | OpenAI / cost relevance |
|------|----------------|-------------------------|
| `sarahNewsEditorialPolicy.js` | **SN-05** — topic labels, editorial priority scoring, soccer/entertainment/politics signals for ranking | Indirect — influences which stories get prominence and LLM rewrite volume; **not** the rewrite executor itself |
| `sarahNewsPublicSanitize.js` | Consumer JSON hygiene — strips publisher/link fields; Sarah-authored presentation | No model calls |

**December 14–15 spike:** Suspected drivers remain **News LLM rewrite batch**, Personal Sarah tool loops, voice/vision (see HYBRID-02). These two files are **supporting News UX/editorial**, not new LLM surfaces. They **do** mean production News behaviour may differ from **GitHub-only** builds until committed.

### Provenance summary table

| Deployment ID | Method | Source | News untracked modules | HYBRID-03 | Status |
|---------------|--------|--------|------------------------|-----------|--------|
| `cb2ea7df` | CLI (prior) | Local tree | Unknown without image inspect | Prior hybrid stack | Replaced |
| **`90508905`** | **CLI** | Local @ ~`9bf510c` + **untracked news** | **Included (inferred VERIFIED)** | **Yes** | **SUCCESS — serving** |
| `fa140d74` | **GitHub** | `926ddf1` | **Missing** | Yes (code) | **FAILED startup** |

**Operational risk:** Latest Git push can show **“Deploy failed”** in Railway while traffic remains on `90508905`. **Do not redeploy from GitHub** until the two News files are committed (separate approved change — out of scope for this read-only pass).

---

## 2. Production API smoke (unauthenticated)

| Endpoint | HTTP | Interpretation |
|----------|------|----------------|
| `GET /api/health` | 200 | Process healthy on active image |
| `POST /api/personal-sarah/chat` (no Bearer) | 400 | Route mounted (auth/body validation before success) |
| `GET /api/personal-sarah/usage/turns/:id` (no Bearer) | 401 | Usage API mounted; auth enforced |

**Not demonstrated without Firebase ID token:** `usageTurn` field shape, `intelligenceTier`, `capabilityModule`, `modelCallDetails`, `estimatedProviderCostUsd`.

---

## 3. HYBRID-05 functional test matrix

| # | Test | Expected | Status |
|---|------|----------|--------|
| 1 | Personal Sarah chat | `usageTurn` on JSON | **Pending** — needs Bearer token |
| 2 | Model selection | `usageTurn.model` matches routed tier | **Pending** |
| 3 | Intelligence routing | `usageTurn.intelligenceTier` (e.g. economy on “Hi”) | **Pending** |
| 4 | Learning chat | `capabilityModule: "sarah_learning"` | **Pending** |
| 5 | Attachment + question | `modelCallDetails` includes vision model, `round: -1` | **Pending** |
| 6 | Multi-round / tools | `modelCalls` > 1, multiple `modelCallDetails` | **Pending** (prompt: reminder or search) |
| 7 | Cost | `estimatedProviderCostUsd` > 0, sane vs tokens | **Pending** |
| 8 | Usage API | `GET .../usage/turns/:turnId` matches chat `usageTurn` | **Pending** |
| 9 | OpenAI reconcile | Dashboard completions ≈ `modelCalls` in window | **Pending** — Spencer dashboard |
| 10 | Sarah Call auth | Negotiate 200 | **Open** (separate gate) |
| 11 | SW device | Correct assets offline/online | **Open** |
| 12 | Company two-tenant | Isolation | **Open** |
| 13 | Dec 14–15 incident | Log/export reconcile | **Open** |

---

## Spencer — your turn (produce HYBRID-05 evidence)

Use Sarah app or DevTools → copy Firebase **ID token** (short-lived). Redact token in pastebacks.

### A. Simple Personal chat (economy tier)

```bash
curl -s -X POST "https://ziricai-production.up.railway.app/api/personal-sarah/chat" \
  -H "Authorization: Bearer REDACTED" \
  -H "Content-Type: application/json" \
  -d '{"message":"Hi Sarah — HYBRID-05 smoke"}' | jq '.usageTurn | {turnId, model, intelligenceTier, capabilityModule, modelCalls, modelCallDetails, inputTokens, outputTokens, estimatedProviderCostUsd}'
```

Save `turnId`.

### B. Persisted turn

```bash
curl -s "https://ziricai-production.up.railway.app/api/personal-sarah/usage/turns/TURN_ID" \
  -H "Authorization: Bearer REDACTED" | jq '.usageTurn | {turnId, intelligenceTier, capabilityModule, modelCallDetails, estimatedProviderCostUsd}'
```

Compare to (A) — fields should match (sanitized).

### C. Learning

POST to your learning session chat endpoint with a short message; confirm `capabilityModule == "sarah_learning"`.

### D. Attachment (optional)

Image upload flow in app → one chat message; confirm extra `modelCallDetails[]` entry (vision model).

### E. OpenAI dashboard

Same 15-minute window: note **completion requests** vs sum of `modelCalls` from A–D (exclude News edition compile if not triggered).

**Paste back:** redacted `usageTurn` JSON snippets, `turnId`, OpenAI screenshot or counts, and any mismatch notes.

---

## 4. Acceptance gaps (unchanged)

- **Production functional acceptance** — not granted (no authenticated usage evidence yet).
- **Deploy / Git alignment** — GitHub `926ddf1` **cannot** boot API without committing News modules; production depends on **CLI image `90508905`**.
- **Sarah Call, SW, Company isolation** — still open per HYBRID-02/04.
- **Sarah Voice** — unchanged; do not alter during Live integration work.
- **Dec 14–15** — still open; HYBRID-03 forward attribution does not retroactively explain spike.

---

## 5. Recommended sequence (no action taken in HYBRID-05 pass)

1. Spencer completes §3 tests → paste evidence.  
2. **Separate approved commit** (not HYBRID-05): add `sarahNewsEditorialPolicy.js` + `sarahNewsPublicSanitize.js` + `test/sn-news-editorial.test.mjs` so GitHub deploys match `90508905`.  
3. Only then: controlled redeploy from **clean worktree** at that commit.  
4. Continue HYBRID-05 gates before further model migration.

**Do not declare production acceptance on HTTP 200 alone.**