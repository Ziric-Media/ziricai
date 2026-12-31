# SC-01K — Scoped commit list (preparation only)

**Date:** 2026-12-31  
**Purpose:** Explicit stage list for a future checkpoint commit. **Not staged, committed, pushed, or deployed.**

**Exclude from this commit:** tests (`test/sc-01*`), emulator script (`scripts/run-sc-01kb-firestore-emulator.mjs`), architecture docs (optional separate docs commit), `package.json` / `firebase.json` dev-emulator tooling unless Spencer wants test harness in repo, unrelated WIP.

**UAT flags (unchanged):** `SARAH_CALL_REALTIME_PROVIDER_TOOLS=false`, home Call UI dev-gated, no consequential tools.

---

## Table A — Railway runtime (API)

### A1. Sarah Call core (`services/sarah/call/`)

| Path | Status |
|------|--------|
| `sarahCallConfig.js` | **Modified** |
| `sarahCallStore.js` | **Modified** |
| `sarahCallService.js` | **Modified** |
| `sarahCallInstructions.js` | **Modified** |
| `sarahCallRealtimeService.js` | **Modified** |
| `sarahCallSdp.js` | Tracked (no local diff in scoped status — include if already on branch) |
| `sarahCallUsage.js` | **New** |
| `sarahCallRealtimeUsageCollector.js` | **New** |
| `sarahCallCompanyAccess.js` | **New** |
| `sarahCallRealtimeTeardown.js` | **New** |
| `sarahCallToolGateway.js` | **New** |
| `sarahCallToolPolicy.js` | **New** |
| `sarahCallToolOrchestrator.js` | **New** |
| `sarahCallToolIdempotency.js` | **New** |
| `sarahCallRealtimeToolSchemas.js` | **New** |

### A2. API mount

| Path | Status |
|------|--------|
| `services/api/sarahCallRoutes.js` | **Modified** |
| `api/app.js` | Tracked — verify diff is Sarah Call mount only before staging |

### A3. Runtime dependencies (see `SC-01I_RAILWAY_ONLY_MANIFEST.md`)

| Path | Status | Relationship |
|------|--------|----------------|
| `services/database/firestoreAdmin.js` | **Modified** | Emulator-safe `demo-*` init; production Admin unchanged when creds set |
| `services/database/firestoreClient.js` | Tracked | Call persistence + `runAdminFirestoreTransaction` for tool idempotency |
| `services/database/schema.js` | Tracked | `PERSONAL_SARAH_COLLECTIONS.CALLS` |
| `services/audit/auditLog.js` | Tracked | Used by call service, gateway, company access, orchestrator |

**Pre-existing dependencies (stage only if your branch diff touches them):**  
`hybridModelCatalog.js`, `hybridModelRouter.js`, `consumerAuth` routes, `personalSarah*`, `toolRegistry.js`, `tools/index.js`, `companyReceptionContext.js`, `userConversationService.js`, `businessDirectoryService.js`, `connectionService.js`, `networkIdentityService.js`, `entitlementEngine.js`.

---

## Table B — Sarah frontend + prototype

### B1. Deploy source (`users/`)

| Path | Status |
|------|--------|
| `users/js/sarah-call.mjs` | **Modified** |
| `users/js/sarah-call-realtime-usage.mjs` | **New** |
| `users/js/sarah-call-realtime-tools.mjs` | **New** |
| `users/js/sarah-call-realtime-tool-events.mjs` | **New** |
| `users/js/sarah-call-tool-allowlist.mjs` | **New** |
| `users/js/live-bridge.mjs` | **Modified** (`invokeSarahCallTool`, route allowlist) |
| `users/js/app.js` | **Modified** (hooks; `SARAH_CALL_HOME_UI_ENABLED` still dev-gated) |
| `users/css/sc-call.css` | Tracked (include if SC-01 UI changed) |
| `users/index.html` | **Modified** (`#sc-call-root`, `sc-call.css`) |

### B2. Sync + prototype mirror (post–`sync-sarah-app-ux`)

| Path | Status |
|------|--------|
| `scripts/sync-sarah-app-ux-from-users.mjs` | **Modified** (five call modules in `COPY_PATHS`) |
| `prototype/sarah-app-ux/js/sarah-call.mjs` | **Modified** |
| `prototype/sarah-app-ux/js/sarah-call-realtime-usage.mjs` | **New** |
| `prototype/sarah-app-ux/js/sarah-call-realtime-tools.mjs` | **New** |
| `prototype/sarah-app-ux/js/sarah-call-realtime-tool-events.mjs` | **New** |
| `prototype/sarah-app-ux/js/sarah-call-tool-allowlist.mjs` | **New** |
| `prototype/sarah-app-ux/css/sc-call.css` | Tracked (sync if `users/css/sc-call.css` changed) |
| `prototype/sarah-app-ux/js/live-bridge.mjs` | **Modified** (via sync from users) |
| `prototype/sarah-app-ux/js/app.js` | **Modified** (via sync — review for unrelated diff) |

**Prototype parity:** Completed 2026-12-31 — `node scripts/sync-sarah-app-ux-from-users.mjs`; all five `sarah-call*.mjs` present under `prototype/sarah-app-ux/js/`; `sarah-call-sync-manifest.test.mjs` OK.

---

## Optional separate commit (documentation / local test harness)

Not required for Railway/Netlify runtime:

- `docs/architecture/SC-01*.md`, `docs/deployment/SC-01*.md`
- `test/sc-01*.mjs`, `test/sarah-call-sync-manifest.test.mjs`
- `scripts/run-sc-01kb-firestore-emulator.mjs`
- `package.json` (`test:sc-01kb-firestore`, `firebase-tools` devDependency)
- `firebase.json` emulators block

---

## Deployment gate

| Gate | Status |
|------|--------|
| Prototype sync | **Done** |
| Manifest docs | **Updated** (`SC-01I_RAILWAY_*`) |
| Scoped list | **This file** |
| Git stage/commit | **Not authorised** |
| Railway / Netlify | **Not authorised** |
| UAT / provider tools | **Not authorised** |