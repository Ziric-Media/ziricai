# SC-01I — Railway-only deployment manifest (Sarah Call backend)

**Purpose:** Explicit file scope for API deploy (`railway up` from clean tree).  
**Do not** deploy until Spencer authorises.  
**Excludes:** Netlify/Sarah static assets, marketing/admin/app WIP.

## Required — Sarah Call core

| Path |
|------|
| `services/sarah/call/sarahCallConfig.js` |
| `services/sarah/call/sarahCallStore.js` |
| `services/sarah/call/sarahCallService.js` |
| `services/sarah/call/sarahCallInstructions.js` |
| `services/sarah/call/sarahCallRealtimeService.js` |
| `services/sarah/call/sarahCallSdp.js` |
| `services/sarah/call/sarahCallUsage.js` |
| `services/sarah/call/sarahCallRealtimeUsageCollector.js` |
| `services/sarah/call/sarahCallCompanyAccess.js` |
| `services/sarah/call/sarahCallRealtimeTeardown.js` |
| `services/sarah/call/sarahCallToolGateway.js` |
| `services/sarah/call/sarahCallToolPolicy.js` |
| `services/sarah/call/sarahCallToolOrchestrator.js` |
| `services/sarah/call/sarahCallToolIdempotency.js` |
| `services/sarah/call/sarahCallRealtimeToolSchemas.js` |

## Required — API mount

| Path |
|------|
| `services/api/sarahCallRoutes.js` |
| `api/app.js` (must call `mountSarahCallRoutes`) |

## Required — dependencies (non-exhaustive)

| Path | Why |
|------|-----|
| `services/ai/hybridModelCatalog.js` | Realtime pricing + model candidates |
| `services/ai/hybridModelRouter.js` | `HYBRID_MODULE.SARAH_CALL` |
| `services/auth/consumerAuth.js` | `requireConsumerScope` |
| `services/sarah/personal/personalSarahContext.js` | Call instructions digest |
| `services/sarah/personal/personalSarahTools.js` | Personal tool orchestration (SC-01J) |
| `services/sarah/toolRegistry.js` | Company public reception tools |
| `services/sarah/tools/index.js` | `initSarahTools` |
| `services/sarah/personal/personalSarahTurnUsage.js` | Usage turn persistence |
| `services/sarah/personal/personalSarahTurnUsageStore.js` | |
| `services/sarah/network/companyReceptionContext.js` | Company instructions |
| `services/users/userConversationService.js` | Company thread |
| `services/users/businessDirectoryService.js` | Discoverability gate |
| `services/network/connectionService.js` | Consumer relationship + block checks |
| `services/network/networkIdentityService.js` | Org entity for connections |
| `services/revenue/entitlementEngine.js` | Personal entitlements in instructions |
| `services/database/schema.js` | `PERSONAL_SARAH_COLLECTIONS`, call doc paths |
| `services/database/firestoreAdmin.js` | Admin SDK init (incl. `demo-*` emulator branch for local tests only) |
| `services/database/firestoreClient.js` | `personalSarahDocRef`, `runAdminFirestoreTransaction`, `setDoc`/`getDoc` for calls + idempotency |
| `services/audit/auditLog.js` | `sarah_call.*` tool and lifecycle audit events |

**Idempotency chain:** `sarahCallToolIdempotency.js` → `firestoreClient.runAdminFirestoreTransaction` → Firestore call row `toolIdempotencyCache` (requires `STORAGE_BACKEND=firestore` + Admin credentials on Railway).

## Tests (local; optional on Railway image)

- `test/sc-03-sarah-call.test.mjs`
- `test/sc-01g-sarah-call-usage.test.mjs`
- `test/sc-01g1-sarah-call-realtime-usage.test.mjs`
- `test/sc-01i-company-call-access.test.mjs`
- `test/sc-01i-realtime-teardown.test.mjs`
- `test/sc-01i-tool-gateway.test.mjs`
- `test/sc-01j-tool-orchestrator.test.mjs`
- `test/sc-01k-tool-idempotency.test.mjs`
- `test/sc-01k-company-vertical-routing.test.mjs`
- `test/sc-01ka-realtime-tool-events.test.mjs`
- `test/sc-01kb-tool-idempotency-memory.test.mjs`
- `test/sc-01kb-tool-idempotency-firestore.test.mjs` (requires `SC01KB_FIRESTORE=1`)
- `test/personal-sarah-voice-routes.test.mjs`

## Environment (unchanged by SC-01I)

- `OPENAI_API_KEY` — Realtime
- `SARAH_CALL_ENABLED`, optional `SARAH_CALL_REALTIME_MODEL`, `SARAH_CALL_MAX_DURATION_SEC`
- `SARAH_CALL_REALTIME_PROVIDER_TOOLS` — default `false`; set `true` only after SC-01K UAT

## Explicitly excluded from this manifest

- `users/**`, `prototype/sarah-app-ux/**`, `marketing/**`, `admin/**`, `app/**` (unless unrelated API fixes are separately reviewed)
- Worktree folders (`.*-wt/`, etc.) — use `.railwayignore` + clean worktree