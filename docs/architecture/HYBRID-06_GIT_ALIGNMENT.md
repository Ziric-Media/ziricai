# HYBRID-06 — Git alignment & deployment reproducibility

**Date:** 2026-12-17  
**Branch:** `recovery/sarah-tasks-integration`  
**Authorisation:** Scoped Git checkpoint only — **no push, no Railway/Netlify deploy** in this pass

## Executive summary

GitHub builds at `926ddf1` failed startup because **committed imports referenced two News modules that were not in Git**. Those modules are now tracked unchanged from the working production image (`90508905`). A **clean clone + install** can boot the API without local-only files under `services/`.

---

## 1. Files inspected and preserved (no logic rewrites)

### `sarahNewsEditorialPolicy.js` (SN-05)

| Export / symbol | Purpose |
|-----------------|---------|
| `SOCCER_SIGNAL`, `ENTERTAINMENT_SIGNAL`, politics regexes | Classify story haystack for labels and boosts |
| `storyHaystack` | Normalize headline + summary + sourceDetail |
| `sarahNewsTopicLabel` | UI card label (e.g. “Soccer · SA Premiership”) |
| `editorialPriorityScore` | Numeric boost for slot ranking |
| `detectSarahBreaking` | Fresh soccer/general breaking heuristics |
| `applyEditorialPriorityMix` | Reserve minimum slots for soccer, entertainment, politics |

**Importers (all already in Git):** `sarahNewsArticleComposer.js`, `sarahNewsEditionService.js`, `sarahNewsBreakingService.js`, `sarahNewsSlotPolicy.js`

**OpenAI:** No model calls in this file.

### `sarahNewsPublicSanitize.js`

| Export | Purpose |
|--------|---------|
| `sanitizeSarahNewsStoryForClient` | Strip publisher, link, sourceNote, RSS image hints from story JSON |
| `sanitizeSarahNewsEditionForClient` | Edition-level sanitize; empty `sources[]`; Sarah-authored disclaimer |

**Importers:** `personalSarahRoutes.js`, `sarahNewsIntelligenceService.js`

**OpenAI:** No model calls.

### HYBRID-03 compatibility

No overlap with `personalSarahTurnUsage.js` or hybrid routers. Personal Sarah routes import sanitize only for **News HTTP responses** — orthogonal to usage attribution deployed in `e9aa883`.

---

## 2. Test coverage

| Suite | Result |
|-------|--------|
| `node test/sn-news-editorial.test.mjs` | **Pass** — composer + topic label + sanitize redaction |
| `test/hybrid-03-usage-attribution.test.mjs` | **3/3** |
| `test/hybrid-model-router.test.mjs` | **9/9** |
| `npm run test:cost-01` | **20/20** |

**Total regression (this pass):** 33 tests + editorial script, 0 failures.

`sn-news-editorial.test.mjs` asserts:

- Soccer story → topic label matches `/Soccer/`
- Sanitized story has no `publisher` / `link` on client payload
- Article composer integration (focused detail, teaser length)

---

## 3. Runtime dependency audit (`services/`)

After this commit, **no untracked files remain under `services/`** (verified `git ls-files -o --exclude-standard services/` → empty).

All static imports from committed News stack resolve to tracked paths.

---

## 4. Scoped commit

| Field | Value |
|-------|-------|
| **Commit** | `2871251` |
| **Parent** | `926ddf1` |

### Staged file list (exact)

1. `services/sarah/news/sarahNewsEditorialPolicy.js`
2. `services/sarah/news/sarahNewsPublicSanitize.js`
3. `test/sn-news-editorial.test.mjs`
4. `docs/architecture/HYBRID-05_PRODUCTION_FUNCTIONAL_ACCEPTANCE.md`
5. `docs/architecture/HYBRID-06_GIT_ALIGNMENT.md`

**Not staged:** marketing, admin, app portal, unrelated tests, worktree folders.

---

## 5. Clean-worktree assessment

| Check | Status |
|-------|--------|
| News modules in Git | **After commit: yes** |
| `personalSarahRoutes.js` import `sarahNewsPublicSanitize.js` | Resolves |
| Edition pipeline imports `sarahNewsEditorialPolicy.js` | Resolves |
| Untracked `services/` runtime deps | **None** after commit |
| GitHub Railway build (expectation) | Should pass startup (replaces `fa140d74` failure mode) |
| Repo-wide dirty tree | **Yes** — unrelated WIP still present locally; deploy from **worktree at alignment commit** per `RAILWAY.md` |

---

## 6. Railway deployment readiness checklist (next step — Spencer authorised separately)

- [ ] Push alignment commit to `origin/recovery/sarah-tasks-integration`
- [ ] Confirm Railway GitHub deploy build **SUCCESS** (no `ERR_MODULE_NOT_FOUND` on News sanitize)
- [ ] Confirm new deployment ID ≠ failed `fa140d74`; health `200`
- [ ] Run HYBRID-05 authenticated acceptance (usageTurn, OpenAI reconcile)
- [ ] Update `BACKUP_CHECKPOINTS.md` with commit + deployment ID
- [ ] Dec 14–15 investigation remains **open**

**Do not deploy in HYBRID-06 pass.**

---

## 7. Strategic position

| Item | State |
|------|--------|
| HYBRID-03 on production image `90508905` | Running (until next deploy) |
| Git ≡ production News behaviour | **After push + clean deploy** |
| Production functional acceptance | **Pending** HYBRID-05 live tests |
| Sarah Voice / Sarah Call | Unchanged |