# HYBRID-07 — Authenticated usage verification & clean Git deployment

**Date:** 2026-12-17  
**Programme position:** HYBRID-06 **complete (local)** · HYBRID-05 **pending** · **No push/deploy until Spencer authorises Phase B**

## Principle

**Railway SUCCESS + HTTP 200 ≠ hybrid routing or cost attribution accepted.**  
Evidence must come from **authenticated user turns** and **OpenAI reconciliation**, then from a **Git-sourced build** that matches the aligned tree.

---

## Checkpoint (preserve — do not mix WIP)

| Commit | Contents |
|--------|----------|
| `2871251` | News modules + `sn-news-editorial.test.mjs` + HYBRID-05/06 docs |
| `37e1aee` | HYBRID-06 report hash fix |
| Prior | `e9aa883` HYBRID-03 attribution · `926ddf1` checkpoint notes |

**Branch tip (local):** `37e1aee` on `recovery/sarah-tasks-integration`  
**Active production image (until redeploy):** Railway `90508905` (CLI + untracked News — behaviour now matched in Git by `2871251`)

**Deploy rule:** Railway/Netlify only from a **clean worktree** at the authorised commit — never from dirty marketing/admin/app WIP.

---

## Phase A — Authenticated usage verification (current production)

**Target API:** `https://ziricai-production.up.railway.app`  
**Deployment:** `90508905` (HYBRID-03 live; News stack consistent with aligned Git content)  
**Restrictions:** Normal user test traffic only; no env/credential/code changes.

### A.1 Personal Sarah chat

1. Sign in on Sarah (`sarah.ziricai.com`) or obtain Firebase ID token.
2. `POST /api/personal-sarah/chat` with a simple message (economy-tier smoke).
3. Capture redacted `usageTurn`:
   - `turnId`, `model`, `intelligenceTier`, `capabilityModule` (`personal_sarah`)
   - `modelCalls`, `modelCallDetails[]`, `inputTokens`, `outputTokens`, `estimatedProviderCostUsd`
4. `GET /api/personal-sarah/usage/turns/:turnId` — **must match** chat `usageTurn` (sanitized fields).

### A.2 Learning

Learning session chat → `capabilityModule: "sarah_learning"`; same attribution fields present.

### A.3 Attachment (vision)

Message with image (app upload flow) → `modelCallDetails` includes vision model; `round: -1` or separate call row; tokens > 0.

### A.4 Multi-model (optional but valuable)

Tool or multi-round turn → `modelCalls` > 1; per-call `modelCallDetails`; USD sum plausible.

### A.5 OpenAI reconcile

Same time window as A.1–A.4:

- OpenAI dashboard completion count ≈ sum of `modelCalls` (exclude unrelated surfaces: News edition compile, other users, voice if not tested).
- Note mismatches in HYBRID-07 evidence table.

### Phase A exit criteria

| Gate | Required |
|------|----------|
| `usageTurn` shape on live chat | Yes |
| Persisted turn = response | Yes |
| Learning module attribution | Yes |
| Attachment attribution | Yes (if tested) |
| OpenAI reconcile documented | Yes |
| **Production acceptance** | **Only if all above pass** |

**Deliverable:** Redacted JSON pastebacks + OpenAI counts → [`HYBRID-07_PHASE-A_EXECUTION.md`](HYBRID-07_PHASE-A_EXECUTION.md).

**Local runner (token in shell only):** `node scripts/hybrid-07-phase-a-prod.mjs` with `HYBRID07_ID_TOKEN` set.

---

## Phase B — Clean Git push & Railway deployment (separate authorisation)

**Not started until Spencer explicitly authorises push + deploy after Phase A (or in parallel only if Phase A on `90508905` is time-sensitive).**

1. `git push origin recovery/sarah-tasks-integration` (includes `2871251`, `37e1aee`, HYBRID-07 doc when committed).
2. Deploy via **GitHub-linked Railway build** from clean worktree at pushed tip (not dirty root).
3. Confirm deployment **SUCCESS** (contrast failed `fa140d74` / `MODULE_NOT_FOUND`).
4. Record deployment ID + commit hash equivalence in `BACKUP_CHECKPOINTS.md`.
5. Re-run **minimal** Phase A smoke on new deployment (optional but recommended).

### Phase B exit criteria

| Gate | Required |
|------|----------|
| GitHub build boots API | Yes |
| No `sarahNewsPublicSanitize` MODULE_NOT_FOUND | Yes |
| Health 200 | Yes |
| Git commit ≡ deployed source | Documented in Railway dashboard |

---

## Still open (unchanged)

- Sarah Call authenticated negotiate  
- Netlify service-worker device test  
- Company Sarah two-tenant isolation  
- **December 14–15** usage spike (forward attribution does not explain history)  
- **Sarah Voice** — preserve unchanged during Live work  

---

## Programme status snapshot

| Area | Status |
|------|--------|
| HYBRID-03 implementation | Complete |
| HYBRID-03 on Railway `90508905` | Deployed; health 200 |
| HYBRID-05 functional acceptance | **Pending Phase A** |
| HYBRID-06 Git alignment | Complete local (`2871251`) |
| Push / clean Git Railway deploy | **Pending Phase B authorisation** |
| Dec 14–15 investigation | Open |