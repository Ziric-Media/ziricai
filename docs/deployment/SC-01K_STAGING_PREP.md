# SC-01K — Sarah Call staging preparation (isolated environment)

**Date:** 2026-12-31  
**Document revision:** 2026-12-31 (post-review; locked decisions in §11)  
**Status:** **Preparation only** — staging does **not** exist yet; no deploy, Railway, Firebase, or production changes have been made for this programme step.  
**Purpose:** Design and checklist for a **completely separate** Railway API staging service and Firebase/Firestore project for Sarah Call validation, isolated from ZiricAI production tenants, production data, production Railway, and Sarah Voice production behaviour.

---

## Programme gates (read first)

| Gate | State |
|------|--------|
| Runtime checkpoint (Sarah Call Table A+B) | Git `89c51a5` on `recovery/sarah-tasks-integration` |
| Supporting verification pack (docs, tests, harness) | Git `d8ea03f` (includes `89c51a5` chain via `cfe1f92`) |
| This document | Staging **preparation baseline** (amended after Spencer review) — **not** deployment authorisation |
| Controlled staging deploy | **Pending** explicit Spencer authorisation |
| Production Sarah Call / prod API deploy | **Not authorised** |
| `SARAH_CALL_REALTIME_PROVIDER_TOOLS` on staging | **`false` initially** — separate approval to enable for tool UAT |

### Runtime vs verification (important)

| Commit | Role | Deploy relevance |
|--------|------|------------------|
| **`89c51a5`** | **Runtime** — `services/sarah/call/*`, `sarahCallRoutes`, `firestoreAdmin.js`, `users/` Sarah Call client, prototype sync | **This is the code that must be on disk for staging API/Sarah deploy** |
| **`cfe1f92`** | Backup register row only | No runtime diff vs parent for call stack |
| **`d8ea03f`** | **Verification evidence** — SC-01 docs, `test/sc-01*`, emulator script, `package.json` harness | **Not required** on Railway runtime image; **recommended** as the **Git reference** for “reviewed baseline” (docs + tests at same tree as runtime) |

**Rule:** Before any staging deployment, verify **combined source** from a **clean checkout** at `d8ea03f` (or explicitly document if deploying only `89c51a5` with a recorded diff audit). Confirm working tree matches `docs/deployment/SC-01I_RAILWAY_ONLY_MANIFEST.md` (API) and, when Sarah static is in scope, `SC-01I_RAILWAY_PLUS_SARAH_MANIFEST.md`.

**Source repository (GitHub):** `Ziric-Media/ziricai`  
**Branch:** `recovery/sarah-tasks-integration`

---

## Proposed isolated environment (names — not created yet)

| Component | Proposed name / ID | Notes |
|-----------|-------------------|--------|
| Railway service | **`ziricai-sc01-staging`** | New service; **do not** modify production service `ziricai` |
| Railway project | *(operator choice)* | May live in same Railway account as production or a separate project; **must not** reuse production service link for `railway up` |
| Firebase / Firestore project | **`ziricai-sc01-staging`** (subject to Console availability) | **Locked decision** — see §11; **must not** be production `ziricai` |
| Production Railway | Documented prod target: project `independent-trust`, service `ziricai` | See `docs/deployment/RAILWAY.md` — **leave untouched** |
| Production Firebase | Production project `ziricai` | **No** staging credentials or project ID on staging service |

Do **not** record actual Railway URLs, service IDs, or credential values in this doc until Spencer creates resources and pastes them into a separate ops note.

---

## 1. Railway service creation and Git configuration

**Prerequisites (Spencer):** GitHub access to `Ziric-Media/ziricai`; Railway account; decision on Railway project (new vs existing account project).

### 1.1 Create the staging service (dashboard)

1. Railway → create or open a **non-production** project intended for SC-01 staging.
2. **Add service** → **GitHub Repo** → `Ziric-Media/ziricai`.
3. Name the service **`ziricai-sc01-staging`** (display name; internal service name should be unambiguous in `railway status`).
4. **Root directory:** repository root (required so `services/` resolves; **not** `api/` only).
5. **Build:** Nixpacks (default; matches root `railway.json`).
6. **Start command:** `node api/server.js` (also in `railway.json` and `package.json` `"start"`).
7. **Health check:** path `/api/health`, timeout per `railway.json` (300s) — **pending** verification after first deploy.
8. **Branch:** `recovery/sarah-tasks-integration`.
9. **Deploy pin:** set initial deployment to commit **`d8ea03f`** (full reviewed baseline) or **`89c51a5`** only if explicitly documented; prefer **`d8ea03f`** as the staging source reference per programme decision.
10. **Replicas:** **one** for initial bring-up; scale to **≥ 2** before cross-replica idempotency acceptance (§7.1, §9).

### 1.2 CLI linking hygiene (when deploy is authorised)

From `docs/deployment/RAILWAY.md` — adapted for staging:

- **Never** `railway link` staging worktree to production `independent-trust` / `ziricai`.
- Use a **clean git worktree** at the target SHA; `npm ci`; `railway link` → select **staging project** / **`ziricai-sc01-staging`** only.
- **Never** `railway up` from Spencer’s dirty main working tree (untracked `.*-wt/`, etc.).
- **Verify `.railwayignore`:** at the exact deployment SHA (`d8ea03f` until superseded), confirm the **committed** `.railwayignore` contents (worktree exclusion). Do not rely on uncommitted local edits.

```powershell
git fetch origin
git worktree add ..\ziricai-sc01-staging-deploy d8ea03f
cd ..\ziricai-sc01-staging-deploy
git show HEAD:.railwayignore   # record contents in ops note before first railway up
npm ci
railway link    # staging project + ziricai-sc01-staging ONLY
# railway up --detach   # ONLY after Spencer authorises deploy
```

### 1.3 Networking

- **Pending:** Public Railway URL for staging (assigned at first deploy).
- **Pending:** Custom domain — not required for initial API smoke if testers use Railway URL with CORS.
- **Sarah UAT client (locked):** **local `users/`** frontend against staging API first (§11, §3.8).

---

## 2. Firebase project and Firestore setup

### 2.1 Create dedicated Firebase project

1. [Firebase Console](https://console.firebase.google.com) → **Add project**.
2. Project ID: **`ziricai-sc01-staging`** (locked; choose next available ID in Console only if taken — record in §11 decision log).
3. **Disable** Google Analytics for staging unless explicitly wanted — **pending** product choice.
4. **Do not** import production data or link to production `ziricai` project.

### 2.2 Enable Firestore

1. Build → **Firestore Database** → **Create database**.
2. Choose region (e.g. `eur3` or closest to Railway staging region) — **pending** alignment with Railway region.
3. Start in **production mode** (rules deployed from repo in §4).
4. Wait until database status is **Active** before setting `STORAGE_BACKEND=firestore` on Railway.

### 2.3 Authentication (consumer Sarah Call UAT)

Sarah Call consumer routes use `requireConsumerScope()` → Firebase ID token + existing `userProfiles/{uid}` in storage.

**Staging UAT (locked):**

- Enable **Email/Password** (and any other providers needed for test accounts) on **staging** project only.
- **Authorized domains:** `localhost`, staging Railway host; add staging static origin only when used.
- **Seed data (locked):** **synthetic** staging company, consumer profile(s), and relationship/thread records for Company Sarah — no production tenant copy.

### 2.4 Staging-only service account (Railway Admin SDK)

1. Project Settings → **Service accounts** → **Generate new private key** (staging project only).
2. Store JSON securely; inject into **staging Railway service only** as either:
   - `GOOGLE_APPLICATION_CREDENTIALS_JSON` (full JSON string), **or**
   - `FIREBASE_PROJECT_ID` + `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY` (escaped newlines).
3. **Rule:** No production service account JSON on staging; no staging SA on production Railway.

Server init path: `services/database/firestoreAdmin.js` (production path uses credentials above; `ZIRICAI_FIREBASE_EMULATOR=1` is **local test only** — **must be unset** on Railway staging).

### 2.5 Local `users/` — mandatory staging Firebase web config gate

Pointing the local Sarah frontend at the **staging API URL alone is insufficient.**

`js/firebase-config.js` falls back to **`PRODUCTION_WEB_CONFIG`** (`projectId: ziricai`) when build/runtime overrides are missing. Committed `users/js/site-config.js` may embed production `firebase` and `api` targets for Netlify production builds.

**Before any staging UAT from local `users/`:**

| Check | Pass criterion |
|-------|----------------|
| Web Firebase `projectId` | Staging project (e.g. `ziricai-sc01-staging`), **not** `ziricai` |
| Auth sign-in | Tokens issued by **staging** Firebase Auth |
| API base | Requests go to **staging Railway** URL (or local proxy config), **not** production Railway |
| No silent prod fallback | Overrides via staging `window.__ZIRICAI_CONFIG__.firebase` / env-driven `prepare-sites` — **document the exact local workflow in ops note** — **pending** Spencer/Cursor runbook |

**Gate failure:** abort UAT rather than authenticate against production Firebase while calling staging API (or vice versa).

---

## 3. Environment variable inventory

Set variables on **`ziricai-sc01-staging` only**. Copy semantics from `docs/deployment/RAILWAY.md` and `.env.example`; **values** must be staging-specific unless listed as “review before reuse.”

### 3.1 Production-sensitive — do not reuse without explicit review

| Variable / class | Risk if copied from prod |
|------------------|---------------------------|
| `FIREBASE_PROJECT_ID`, Admin credentials, web `FIREBASE_*` | Writes to production Firestore |
| `GOOGLE_APPLICATION_CREDENTIALS_JSON` | Same |
| `STORAGE_BACKEND=firestore` + prod creds | Production data mutation |
| `DATABASE_URL` (Postgres) | Production job queue / payment adjacency |
| Paystack / Stripe / Meta WhatsApp secrets | Live money / live messaging |
| `PLATFORM_API_KEY` | Could bridge staging callers into prod integrations if URLs wrong |
| `DEFAULT_COMPANY_ID`, `CLIENT_ZERO_*` | May target production tenants or live WhatsApp |
| Production `APP_BASE_URL` / Netlify proxy targets | Wrong CORS and redirect behaviour |

**Programme rule:** No production Firebase project ID, credentials, database, payment configuration, or tenant data on staging without written review and approval. **Do not** resolve missing dependencies by copying production secrets.

### 3.2 Required for healthy API boot (staging)

| Variable | Staging guidance | Required |
|----------|------------------|----------|
| `NODE_ENV` | `production` | Yes |
| `PORT` | Railway-injected | Yes (auto) |
| `STORAGE_BACKEND` | **`firestore`** (after Firestore active + rules deployed) | Yes for Sarah Call durability + SC-01K-B |
| Firebase Admin | Staging SA (§2.4) | Yes with `firestore` |
| `TENANT_SCOPE_ENFORCEMENT` | `strict` (match prod policy) | Yes |
| `PLATFORM_API_KEY` | **New** random secret for staging | Yes |
| `OPENAI_API_KEY` | **Dedicated staging key** where account permits (§3.9) | Yes for Realtime Sarah Call UAT |

### 3.3 Base URLs and CORS (staging)

| Variable | Purpose | Staging guidance (locked) |
|----------|---------|---------------------------|
| `APP_BASE_URL` | CORS / links | **Explicit `http://localhost:<port>`** (or agreed local dev URL) for initial local `users/` UAT |
| `ADMIN_BASE_URL` | CORS | Staging placeholder or unused |
| `MARKETING_BASE_URL` | CORS | Staging placeholder or unused |
| `ZIRICAI_ROOT_URL` | Apex CORS | Optional |
| `RAILWAY_PUBLIC_DOMAIN` | Injected by Railway | Add staging Railway origin when testing from browser against public URL |

When a staging static origin exists later, add it to `APP_BASE_URL` (or agreed multi-origin policy) — **pending** ops note.

**Do not** point **production** Sarah Netlify at staging API.

### 3.4 Sarah Call — staging defaults (initial)

| Variable | Initial staging value | Notes |
|----------|----------------------|--------|
| `SARAH_CALL_ENABLED` | `true` when ready for UAT; `false` until smoke | Product gate |
| `SARAH_CALL_REALTIME_PROVIDER_TOOLS` | **`false`** | Mandatory until separate UAT approval |
| `SARAH_CALL_REALTIME_MODEL` | Optional; default in code `gpt-realtime-2.1` | See `sarahCallConfig.js` |
| `SARAH_CALL_VOICE` | Optional; default `marin` | |
| `SARAH_CALL_MAX_DURATION_SEC` | Optional | 60–7200 |
| `SARAH_CALL_WARN_PERCENT` | Optional | |
| `SARAH_CALL_TRANSCRIPT_RETENTION_DAYS` | Optional | History/consent UAT |

### 3.5 Sarah Call — dependencies (usually unset = code defaults)

No extra env vars beyond OpenAI + Firestore for core call path. Company call UAT uses **synthetic** staging seed data (§2.3).

### 3.6 Omitted on v1 staging (locked)

| Variable / class | Decision |
|------------------|----------|
| Paystack / Stripe | **Omit** |
| WhatsApp (`PHONE_NUMBER_ID`, `WHATSAPP_TOKEN`, `VERIFY_TOKEN`, Meta app secrets) | **Omit** |
| `DATABASE_URL` | **Omit** unless a **verified** SC-01 staging dependency requires Postgres — **none identified for Sarah Call minimal path** |

### 3.7 Optional staging hardening (recommended — verify at first deploy)

Full `api/app.js` `runBackgroundInit()` still runs message/AI/workforce workers (in-memory queue without `DATABASE_URL`) and **default-enabled schedulers**. For minimal Sarah Call staging, consider setting on **staging only** (values to be confirmed at deploy authorisation):

| Variable | Suggested staging value | Rationale |
|----------|-------------------------|-----------|
| `SARAH_NEWS_SCHEDULER_ENABLED` | `false` | Avoid background OpenAI/news work unrelated to SC-01 |
| `PERSONAL_SARAH_REMINDER_SCHEDULER_ENABLED` | `false` | Avoid reminder side effects in empty staging |
| `DEFAULT_COMPANY_ID` | **unset** | Avoid auto-provision of ambiguous tenant |
| `CLIENT_ZERO_*` | **unset** | Avoid WhatsApp integration sync paths |

Startup may still attempt **dental pilot / demo seeds** against **staging** Firestore when `STORAGE_BACKEND=firestore`; writes stay isolated if Firebase project is correct. Prefer synthetic SC-01 seed data over production-like tenant names unless documented.

### 3.8 Client / build-time Firebase (local `users/` — locked path)

See **§2.5** — staging web config is mandatory; no reliance on `PRODUCTION_WEB_CONFIG` during staging UAT.

### 3.9 OpenAI usage protection (staging)

| Requirement | Detail |
|-------------|--------|
| Key | **Dedicated staging/test key** where the OpenAI account can separate or identify staging usage — **a separate key alone does not guarantee a hard billing cap**; subject to account capabilities |
| Monitoring | Usage monitored during all staging test windows |
| Budget | **Small, agreed test budget** documented in ops note before UAT |
| Kill switch | `SARAH_CALL_ENABLED=false` (and provider tools false) immediately if usage is unexpected |
| Exposure | **Never** expose `OPENAI_API_KEY` in frontend code, client bundles, or logs |

### 3.10 Sarah Voice (PSI-07) vs staging API

The staging service runs the **full** Express app (`api/app.js`), which **mounts** `/api/personal-sarah/voice/*` routes. That does **not** authorise using staging to replace or regression-test **production** Sarah Voice.

| Rule | Detail |
|------|--------|
| Production Sarah | Continues using **production** API (production Netlify `/api/*` proxy unchanged) |
| Production Netlify | **No** changes to redirects, `API_BASE_URL`, or site config for SC-01 staging |
| Staging voice routes | May exist on staging API; **not** in scope for SC-01K closure unless explicitly added later |
| Regression | Production Listen/mic/TTS smoke remains against **production** only (§7.2) |

---

## 4. Firestore rules and indexes

### 4.1 Files in repository

| File | Role |
|------|------|
| `firestore.rules` | Security rules |
| `firestore.indexes.json` | Composite indexes |
| `firebase.json` | Maps rules + indexes (`emulators` block is local-only) |

### 4.2 Deploy to staging project (when authorised — Spencer Console / CLI)

**Always use explicit project targeting** — do **not** rely on the Firebase CLI’s selected default project (reduces risk of deploying rules/indexes to production).

```bash
# From clean checkout at d8ea03f; Firebase CLI authenticated
firebase deploy --project <staging-project-id> --only firestore:rules,firestore:indexes
```

Replace `<staging-project-id>` with the locked staging id (e.g. `ziricai-sc01-staging`). **Never** run without `--project` if the CLI default might be production `ziricai`.

Alternatively: deploy rules/indexes via Firebase Console for the **staging** project only.

**Verification (pending after deploy):**

- `npm run verify:firestore` — run against staging project context — **pending** procedure.
- Consumer write paths used by Sarah Call: `PERSONAL_SARAH_COLLECTIONS.CALLS` under personal Sarah docs — see `services/database/schema.js` and `SC-01_SARAH_CALL_IMPLEMENTATION.md`.

---

## 5. Deployment manifest and clean-checkout verification

### 5.1 Railway API manifest

Authoritative list: **`docs/deployment/SC-01I_RAILWAY_ONLY_MANIFEST.md`**

Includes 15× `services/sarah/call/*`, `services/api/sarahCallRoutes.js`, `api/app.js` (`mountSarahCallRoutes`), database/admin dependencies, audit, hybrid usage, company access chain.

### 5.2 Sarah frontend manifest (local UAT tranche)

**`docs/deployment/SC-01I_RAILWAY_PLUS_SARAH_MANIFEST.md`**

For local `users/`: ensure five `sarah-call*.mjs`, `live-bridge.mjs`, `app.js` at `d8ea03f`; run `node test/sarah-call-sync-manifest.test.mjs` from clean tree.

Home Call UI remains **dev-gated** in `users/js/app.js` (`SARAH_CALL_HOME_UI_ENABLED` / `?sarahCallDev=1`) unless Spencer explicitly enables for staging UAT.

### 5.3 Pre-deploy verification checklist (Cursor / Spencer — no deploy yet)

| Step | Command / action | Pass criterion |
|------|------------------|----------------|
| Clean tree | `git worktree add` at `d8ea03f` | No unrelated files in deploy upload |
| Runtime parent | `git merge-base --is-ancestor 89c51a5 HEAD` | Runtime commit in history |
| `.railwayignore` | `git show d8ea03f:.railwayignore` | Contents recorded; worktrees excluded |
| Import closure | Dynamic import all `services/sarah/call/*` + `sarahCallRoutes.js` | Exit 0 |
| Manifest diff | Compare `89c51a5` file list to `SC-01K_SCOPED_COMMIT_LIST.md` | No surprise paths |
| Local tests | `node --test test/sc-01*.mjs` excluding firestore if no emulator | All pass except optional emulator test |
| Voice guard | `node test/personal-sarah-voice-routes.test.mjs` | Pass |
| Provider tools default | Inspect `sarahCallConfig.js` | Default `SARAH_CALL_REALTIME_PROVIDER_TOOLS` false |
| Minimal env boot | §5.4 dependency closure review | API starts without Postgres/WhatsApp/payment secrets |

### 5.4 Pre-deploy dependency closure (minimal staging — no prod secrets)

**Goal:** Confirm omitting Postgres, WhatsApp, and payment variables does **not** prevent API startup or cause background work against **production** services.

**Code baseline (audit at `d8ea03f`):**

| Area | Behaviour without optional secrets |
|------|-------------------------------------|
| Boot | `api/server.js` lazy-loads `app.js`; missing WhatsApp/OpenAI keys log as optional — **do not block listen** |
| Queue | `DATABASE_URL` unset → **in-memory** queue backend (`services/queue/queueConfig.js`) |
| Payments | Webhook routes exist; without provider secrets, live payment capture should not activate — **pending** staging smoke |
| WhatsApp | `/webhook` returns 401 without Meta secrets; Client Zero sync **skipped** if `CLIENT_ZERO_*` unset |
| `runBackgroundInit` | Starts workers + schedulers (news, personal reminders) unless disabled (§3.7) |
| Firestore seeds | Demo/pilot seeds target **configured** `FIREBASE_PROJECT_ID` only — isolation depends on **staging** Admin creds |

**Pre-deploy actions:**

1. From clean tree at `d8ea03f`, run import closure and `GET /api/health` locally with **staging-shaped** env (memory or staging Firestore) and **without** `DATABASE_URL`, payment, or WhatsApp vars — **pending** recorded log.
2. Confirm no env var points at production Firebase or production Postgres.
3. If boot fails due to an **unrelated** mandatory dependency, **fix via staging-appropriate config or staging code change in a separate authorised change** — **never** copy production credentials.

**Unresolved (pending first staging boot):** exact log lines and health payload when schedulers are disabled vs left default.

### 5.5 `railway.json` (repository)

```json
{
  "deploy": {
    "startCommand": "node api/server.js",
    "healthcheckPath": "/api/health",
    "healthcheckTimeout": 300
  }
}
```

Entry: `api/server.js` — lazy-loads full app including Sarah Call routes.

---

## 6. Isolation gates (prove staging ≠ production)

Run after **first staging deploy is authorised** and service is up. **All pending** until real URLs and project IDs exist.

| # | Gate | How to verify | Fail action |
|---|------|----------------|-------------|
| I1 | Railway service identity | `railway status` shows **`ziricai-sc01-staging`**, not prod `ziricai` | Stop; relink |
| I2 | Firebase project ID | Staging env `FIREBASE_PROJECT_ID` ≠ production `ziricai` | Rotate creds; fix vars |
| I3 | No prod credentials | Staging variables contain no prod SA email / prod JSON fingerprint | Remove and regenerate staging SA |
| I4 | Storage writes | Create test call row; confirm in **staging** Console only | Disable service if prod touched |
| I5 | Production Railway | Prod service unchanged (no deploy, no variable edits) | Incident: document and revert prod |
| I6 | Production Sarah Voice | Production Sarah Netlify still proxies to **production** API | **No** prod Netlify redirect or API base URL changes |
| I7 | OpenAI / webhooks | Staging not receiving prod Meta webhooks | Webhook URL remains prod-only |
| I8 | Idempotency mode | Persistence label `firestore_admin_transaction` when `STORAGE_BACKEND=firestore` + Admin OK | Fix creds before tool UAT |
| I9 | Local `users/` Firebase | Browser config shows staging `projectId` (§2.5) | Abort UAT |

### 6.1 Staging health and config checks (post-deploy)

| Check | Request | Expected (initial) |
|-------|---------|---------------------|
| Health | `GET /api/health` on staging public URL | `200`, not perpetual `503 starting` |
| Call config | `GET /api/sarah-call/config` with valid consumer auth | `realtimeProviderTools: false` |
| Call disabled | Same with `SARAH_CALL_ENABLED=false` | Feature off per config |
| Realtime | Start session (UAT) | Requires staging `OPENAI_API_KEY`; errors must not reference prod project |

---

## 7. Controlled staging UAT sequence

Reference: `docs/architecture/SC-01K_MANIFEST_DIFF_AUDIT.md` Gate 2, `SC-01K_REALTIME_TOOL_EVENT_CONTRACT.md`, `SC-01K_B_IDEMPOTENCY_VERIFICATION.md`.

**Preconditions:** Isolation gates passed; `SARAH_CALL_REALTIME_PROVIDER_TOOLS=false`; Call UI dev-gate or explicit staging UI approval; §2.5 Firebase gate passed for local client.

| Phase | Scope | Evidence to collect |
|-------|--------|---------------------|
| U1 | **Personal Sarah call** — duplex audio, interrupt, reconnect, clean end | Call ids, heartbeat/end payloads, client logs |
| U2 | **Company Sarah call** — synthetic staging company; authorised consumer | 403 cases; tool context in logs |
| U3 | **WebRTC provider events** — log `response.*` / `conversation.*` (redacted) | Compare to event contract doc |
| U4 | **Tool execution** — **only after flag approval** `SARAH_CALL_REALTIME_PROVIDER_TOOLS=true` | Safe read-only tools; HTTP `POST …/tools/invoke` |
| U5 | **Usage attribution** | `realtimeUsage` on end; `usageSummary` / turn usage ids |
| U6 | **Idempotency** | Duplicate tool keys → single execution; **multi-replica** test when replicas ≥ 2 |
| U7 | **History & transcripts** | History list; transcript grant vs decline |

### 7.1 Replica count vs acceptance criteria

| Environment | Replica count | What it can prove |
|-------------|---------------|-------------------|
| **Initial staging bring-up** | **1** | Health, config, basic functional UAT (U1–U5, U7), WebRTC event capture (U3) |
| **Cross-replica idempotency acceptance** | **≥ 2** | Parallel duplicate tool claims across processes (U6); required for SC-01K **multi-replica** closure |
| **Emulator tests** (`test/sc-01kb-tool-idempotency-firestore.test.mjs`) | N/A (local) | **Supporting evidence** for Firestore transaction logic only — **does not** satisfy live multi-replica requirement |

**Programme rule:** **SC-01K cannot formally close its multi-replica idempotency requirement** until **real staging evidence** exists with **≥ 2** Railway replicas and documented U6 results.

When replicas ≥ 2:

1. Confirm `getSarahCallToolIdempotencyPersistenceLabel()` → `firestore_admin_transaction`.
2. Parallel duplicate invokes with same idempotency key → one winner.
3. Stale pending → `409 SARAH_CALL_TOOL_STALE_PENDING` per `SC-01K-B`.

### 7.2 Sarah Voice regression (production only)

| Check | Where | Expected |
|-------|--------|----------|
| Listen / TTS | Production Sarah + **production** API | Unchanged behaviour |
| Mic / transcribe | Production `/api/personal-sarah/voice/*` | `verify:personal-sarah-voice-routes` on prod deploy path |
| Staging API | May mount voice routes | **Not** used for production Sarah Voice regression |

**Explicit:** Do not change production Netlify redirects or API base URLs during SC-01 staging.

---

## 8. Rollback and incident containment

### 8.1 Staging rollback (preferred)

| Action | When |
|--------|------|
| Set `SARAH_CALL_ENABLED=false` on **staging** | Immediate stop of new calls |
| Set `SARAH_CALL_REALTIME_PROVIDER_TOOLS=false` | Stop provider tool path |
| Revoke or rotate staging `OPENAI_API_KEY` if usage anomaly | OpenAI spend containment |
| Railway → redeploy previous staging deployment image / SHA | Code regression |
| Remove staging public URL from local client config | Stop client traffic |

No production rollback required if isolation gates held.

### 8.2 If production was touched (severity: high)

1. Stop staging service; revoke staging credentials if leaked to wrong project.
2. Audit production Firestore for unexpected `personalSarah` call docs — **pending** query playbook.
3. Do **not** enable Sarah Call on production without separate production authorisation.
4. Document incident; re-run isolation gates before resuming staging.

### 8.3 Git rollback reference

| Need | SHA |
|------|-----|
| Last known-good runtime | `89c51a5` |
| Full evidence tree | `d8ea03f` |
| Pre–SC-01K Table A+B | `cfe1f92^` → `6f90075` (only if explicitly approved) |

---

## 9. Preparation vs deployment authorisation vs production acceptance

| Phase | Who | Outcome |
|-------|-----|---------|
| **Preparation** | Staging prep doc + Spencer Firebase/Railway setup | This document; resources **not** created until authorised |
| **Documentation checkpoint** | Spencer | Docs-only commit/push of amended `SC-01K_STAGING_PREP.md` — **separate** explicit decision |
| **Deployment authorisation** | Spencer explicit go | Clean worktree deploy to **`ziricai-sc01-staging`** only |
| **Staging UAT (1 replica)** | Spencer + testers | Functional evidence; **does not** close multi-replica idempotency |
| **Staging UAT (≥ 2 replicas)** | Spencer + testers | Cross-replica idempotency evidence for SC-01K |
| **SC-01K formal closure** | Spencer / Astra | Live WebRTC + **staging** multi-replica evidence |
| **Production acceptance** | Separate programme | **Not** in scope |

**Replicas summary (locked):** **One** replica for bring-up and functional UAT; **two or more** required for cross-replica idempotency acceptance; emulator tests are supporting only.

---

## 10. Sources consulted

| Document / asset | Use |
|------------------|-----|
| `docs/deployment/SC-01I_RAILWAY_ONLY_MANIFEST.md` | Railway file scope |
| `docs/deployment/SC-01I_RAILWAY_PLUS_SARAH_MANIFEST.md` | Sarah client scope |
| `docs/deployment/SC-01K_SCOPED_COMMIT_LIST.md` | Table A+B vs verification pack |
| `docs/architecture/SC-01K_MANIFEST_DIFF_AUDIT.md` | UAT plan, manifest gaps |
| `docs/architecture/SC-01K_REALTIME_TOOL_EVENT_CONTRACT.md` | WebRTC event contract |
| `docs/architecture/SC-01K_B_IDEMPOTENCY_VERIFICATION.md` | Idempotency / replica honesty |
| `docs/architecture/SC-01I_SECURITY_DEPLOYMENT_READINESS.md` | Auth, teardown, tool policy |
| `docs/architecture/SC-01J_REALTIME_TOOL_ORCHESTRATION.md` | Tool orchestration |
| `docs/architecture/SC-01_SARAH_CALL_IMPLEMENTATION.md` | Call implementation overview |
| `docs/deployment/RAILWAY.md` | Service shape, env vars, worktree deploy hygiene |
| `docs/deployment/FIRESTORE_PRODUCTION.md` | Firestore linking patterns (adapt for staging) |
| `railway.json` | Health check and start command |
| `api/app.js` (`runBackgroundInit`) | Background workers / schedulers / seeds |
| `services/sarah/call/sarahCallConfig.js` | Sarah Call env defaults |
| `services/database/firestoreAdmin.js` | Admin / emulator guard |
| `js/firebase-config.js`, `users/js/site-config.js` | Firebase fallback / local client risk |
| `.env.example` | General env catalogue |
| Spencer review 2026-12-31 | Locked decisions §11 |

---

## 11. Configuration decisions (locked) and decision log

**Decision date:** 2026-12-31  
**Reviewed by:** Spencer (full document review); provisioning **not** authorised by that review.

### 11.1 Locked decision table

| # | Topic | Decision |
|---|--------|----------|
| 1 | Firebase project ID | **`ziricai-sc01-staging`**, subject to Firebase Console availability |
| 2 | Sarah UAT client | **Local `users/`** frontend against **staging API** first |
| 3 | Company / consumer test data | **Synthetic** staging company, consumer, relationship/thread records only |
| 4 | OpenAI key | **Dedicated staging key** where account permits; **usage monitoring**; **agreed test budget**; kill switch via `SARAH_CALL_ENABLED` — separate key does **not** alone guarantee a hard billing cap |
| 5 | Initial Railway replicas | **One** for basic bring-up and functional UAT |
| 6 | Multi-replica idempotency proof | Scale staging to **≥ 2 replicas** before cross-replica acceptance; SC-01K **cannot** close multi-replica requirement on one replica |
| 7 | CORS | **Explicit localhost** origin initially; add staging origins when available |
| 8 | Payments / WhatsApp / Postgres | **Omit** unless a **verified** dependency requires otherwise (none for minimal Sarah Call path at audit time) |
| 9 | `.railwayignore` | Verify **committed** file at exact deployment SHA before first `railway up` |
| 10 | Backup register | Optional **separate docs-only** `BACKUP_CHECKPOINTS.md` row after first staging deployment — not bundled into staging deploy |

### 11.2 Decision log (preserves original open questions)

| # | Original question (as raised in v1 prep doc) | Decision | Rationale |
|---|-----------------------------------------------|----------|-----------|
| 1 | Firebase project ID final name if `ziricai-sc01-staging` is unavailable | Use `ziricai-sc01-staging` if available; else next available ID recorded in ops note | Isolation naming; no prod project |
| 2 | Sarah client surface: local `users/` vs staging Netlify | **Local `users/`** first | Faster iteration; avoids prod Netlify; pairs with §2.5 Firebase gate |
| 3 | Staging consumer seed data: script vs manual | **Synthetic** records (manual or staging-only script — **pending** runbook) | Company Sarah auth needs discoverability + relationship + thread |
| 4 | OpenAI key policy | Dedicated staging key + monitoring + budget; no frontend/log exposure | Cost and abuse containment; billing caps depend on OpenAI account features |
| 5 | Railway replica count | **1** then **≥ 2** for idempotency | Cost/simplicity vs SC-01K-B acceptance criteria |
| 6 | CORS `APP_BASE_URL` | Localhost first; staging origin when known | Matches local client decision |
| 7 | `BACKUP_CHECKPOINTS` after first staging deploy | Optional separate docs commit | Keeps deploy vs documentation checkpoints distinct |
| 8 | Payment / WhatsApp / Postgres on v1 staging | **Omit** | Sarah Call minimal path; reduce prod adjacency |
| 9 | `.railwayignore` at deploy SHA | Verify `git show <sha>:.railwayignore` before deploy | Dirty tree / worktree upload risk |

---

## 12. Document execution record

| Action | Status |
|--------|--------|
| Initial `SC-01K_STAGING_PREP.md` authored | 2026-12-31 |
| Full document review (Spencer) | 2026-12-31 — provisioning **not** authorised |
| **Documentation revised** per review (§11 locked, safeguards A–E, §5.4) | 2026-12-31 |
| Application code changes | **No** |
| Firebase / Railway changes | **No** |
| Environment variable changes | **No** |
| Git commit / push | **No** (separate explicit decision after amended baseline approved) |
| Deploy | **No** |
| Staging environment exists | **No** |

### Unresolved technical questions (pending)

1. **Local `users/` staging Firebase workflow** — exact steps to override `site-config.js` / `PRODUCTION_WEB_CONFIG` (env, `prepare-sites`, or local-only config file) — **pending** runbook.
2. **`.railwayignore` at `d8ea03f`** — whether committed on that SHA or only on later local tree — **verify at commit/deploy time**.
3. **Minimal staging boot log** — confirm health `200` with recommended scheduler disables (§3.7) and without Postgres/WhatsApp/payment — **pending** first authorised deploy or local parity test.
4. **Synthetic company seed** — authoritative script or Mission Control manual steps for staging Firestore — **pending**.
5. **OpenAI account** — whether a dedicated staging key with acceptable monitoring/spend limits is available — **pending** Spencer confirmation.
6. **Firebase Analytics** on staging project — on/off — **pending** product choice.
7. **Firestore region** vs Railway region alignment — **pending** provisioning.

---

## Recommended sequence (governance)

1. **Approve** this amended document as the staging preparation baseline.  
2. **Separate decision:** docs-only commit and push of `SC-01K_STAGING_PREP.md` only.  
3. **Separate decision:** create Railway `ziricai-sc01-staging` and Firebase `ziricai-sc01-staging`.  
4. **Separate decision:** first staging deploy and UAT.  
5. **Production** Sarah Call launch remains a **separate** programme gate.