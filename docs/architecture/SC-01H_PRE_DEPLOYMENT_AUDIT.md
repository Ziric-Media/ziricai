# SC-01H — Sarah Call pre-deployment audit (read-only)

**Date:** 2026-12-31  
**Scope:** Combined SC-01 implementation (SC-03 baseline + SC-01A–G.1 incremental)  
**Authorisation:** Audit only — **no Railway, Netlify, git push, or production config changes**  
**E2E provider usage on live OpenAI:** **Not verified** (pending Spencer UAT)

## Executive summary

| Verdict | Statement |
|---------|-----------|
| **Railway API deploy readiness** | **Conditional go** — Sarah Call backend is cohesive, authenticated, and tested locally; deploy only from a reviewed file set (see §9). Gaps below are **acceptance / hardening**, not blockers to a **dev/staging** API deploy if Spencer authorises. |
| **Netlify Sarah deploy readiness** | **Conditional go** — requires `sarah-call-realtime-usage.mjs` in deploy bundle (sync script gap, §9). |
| **SC-01 programme acceptance** | **Not met** — tool sideband, live duplex UAT, production usage E2E, and several security/tenant items remain open. |

## 1. Call lifecycle and cleanup

| Check | Result | Evidence |
|-------|--------|----------|
| Start → connect → heartbeat → end | **Pass** | `sarahCallService.js`, `sarah-call.mjs` |
| Client connect failure calls `/end` | **Pass** | `CLIENT_CONNECT_FAILED` in `startSarahCallSession` |
| Stale `connecting` / `active` recovery | **Pass** | `isCallSessionStale`, `replaceActive` on start |
| Max duration enforced | **Pass** | `heartbeatSarahCall` → `DURATION_LIMIT` + usage finalise |
| Failed negotiate finalises usage | **Pass** | `catch` in `startSarahCall` |
| OpenAI session explicit server hang-up | **Gap** | WebRTC teardown is **client-side**; no server `DELETE` to OpenAI session ref documented in repo. Relies on provider timeout. **Low risk** if heartbeats stop; note for runaway monitoring. |
| Abandoned provider sessions | **Partial** | Stale call rows cleared; provider-side session lifecycle not instrumented. |
| Multi-replica Railway heartbeats | **Gap** | `sarahCallStore` memory cache + Firestore; stale detection uses `updatedAt` — **not production-verified** on multi-instance (noted in SC-03). |

## 2. Personal vs Company Sarah separation

| Check | Result | Evidence |
|-------|--------|----------|
| API surface | **Pass** | Consumer-only `requireConsumerScope()` on all `/api/sarah-call/*` |
| Call storage scope | **Pass** | Calls under `personalSarah/{consumerUid}/calls/{callId}` for **both** personal and company calls |
| Company context on company calls | **Pass** | `companyId`, `companyName`, `conversationId` on record; instructions via `buildCompanyCallInstructions` |
| Company authorization model | **Partial** | `assertCompanyDiscoverableAsync` — consumer→discoverable business, **not** portal staff / `isCompanyMember` |
| Cross-user call/transcript access | **Pass** | `loadCall(uid, callId)` enforces `uid`; detail/history only for authenticated consumer |
| Cross-tenant company data in calls | **Pass (consumer model)** | No server path returns another user’s calls; companyId is metadata on consumer-owned row |
| Portal `app/` Company Sarah call | **N/A** | No `sarah-call` in portal; out of SC-01 consumer scope |

## 3. Transcript consent

| Check | Result | Evidence |
|-------|--------|----------|
| Explicit UI consent | **Pass** | Preflight radios in `sarah-call.mjs`; start disabled until choice |
| Server stores consent | **Pass** | `transcriptConsent`, `consentAt`, `consentRemember` |
| No transcript without consent | **Pass** | `endSarahCall` clears segments; `persistCall` writes `[]` when not granted |
| Public API withholds segments | **Pass** | `publicCallDetail` returns `[]` when not granted |
| Mic ≠ transcript | **Pass** | Separate preflight copy and server fields |
| Raw audio retention | **Pass** | Not implemented (SC-01 scope) |

## 4. Realtime session credential security

| Check | Result | Evidence |
|-------|--------|----------|
| Long-lived OpenAI key in browser | **Pass** | Key only in `sarahCallRealtimeService.js` server env |
| Client receives answer SDP only | **Pass** | `answerSdp` / `answerSdpB64` from negotiate |
| Ephemeral client secret pattern | **N/A** | Architecture is **server-mediated WebRTC** (`POST /v1/realtime/calls`), not client ephemeral key |
| Instructions in session config | **Pass** | Built server-side; sliced to 12k in negotiate |
| Safety identifier | **Pass** | `OpenAI-Safety-Identifier` hashed uid |
| Logging secrets / SDP in responses | **Partial** | Errors log truncated messages server-side; ensure Railway logs retention policy (ops, not code) |

## 5. Usage finalisation and idempotency

| Check | Result | Evidence |
|-------|--------|----------|
| One usage turn per call | **Pass** | `pturn_call_*` + `usageFinalizedAt` guard |
| Duplicate `/end` | **Pass** | `finalizeSarahCallUsage` + `persistPersonalSarahTurnUsage` duplicate |
| Duration-only when no provider metrics | **Pass** | `duration_only`, `estimatedProviderCostUsd: null` |
| Client forwarding (SC-01G.1) | **Pass (local)** | `realtimeUsage` on `/end`; server validation |
| Credits | **Pass** | Remain null |
| Malicious client usage | **Pass** | Forbidden fields rejected; out-of-range ignored |
| Model/pricing from client | **Pass** | `realtimeModel` from server call record only |
| Max-duration heartbeat + client `/end` | **Pass** | Idempotent second finalise |
| `usage.type: duration` audio billing | **Documented unknown** | Not collected; do not assume token fields capture all audio billing |

## 6. Client / server usage collector agreement

| Check | Result | Evidence |
|-------|--------|----------|
| Parity test | **Pass** | `sc-01g1-sarah-call-realtime-usage.test.mjs` deep-equals payloads |
| Sync discipline | **Risk** | Two files: `services/.../sarahCallRealtimeUsageCollector.js` and `users/js/sarah-call-realtime-usage.mjs` — **manual parity**; test guards drift |

## 7. Sarah Voice regression protection

| Check | Result | Evidence |
|-------|--------|----------|
| Code boundary | **Pass** | No imports/references to voice routes under `services/sarah/call/` |
| API boundary | **Pass** | Separate `/api/personal-sarah/voice/*` vs `/api/sarah-call/*` in `live-bridge.mjs` |
| UI module | **Pass** | `sarah-call.mjs` separate from voice note controls |
| Automated test | **Pass** | `personal-sarah-voice-routes.test.mjs` OK (2026-12-31 audit run) |

## 8. Production configuration changes

| Check | Result |
|-------|--------|
| Railway env / `railway.json` modified for SC-01 | **None** in SC-01 file set |
| Netlify toml / env for SC-01 | **None** |
| Feature flags in repo | `SARAH_CALL_HOME_UI_ENABLED` still dev-gated in `users/js/app.js` (production home Call **off** until explicit flip + deploy) |

## 9. Proposed deployment file scope

### Railway (`railway up` uploads working tree minus `.railwayignore`)

**Sarah Call API — include:**

- `services/sarah/call/*` (all 8 modules, including **untracked** `sarahCallUsage.js`, `sarahCallRealtimeUsageCollector.js`)
- `services/ai/hybridModelCatalog.js` (realtime pricing helpers)
- `services/api/sarahCallRoutes.js`, `api/app.js` (mount already present)
- Tests optional (uploaded but not executed on Railway)

**Not required on Railway but present in dirty tree:** large unrelated `M` files across marketing/app/admin — **deploy hygiene:** prefer **clean worktree** at a commit or confirm `.railwayignore` excludes `.*-wt/` etc. (see `docs/deployment/RAILWAY.md`).

**Last known production deployment:** `0e0f2d1b-ffc9-442d-8afc-610c0491ec57` — **does not** include SC-01G.1 untracked files until redeploy.

### Netlify Sarah (when authorised)

**Include:**

- `users/js/sarah-call.mjs`
- `users/js/sarah-call-realtime-usage.mjs` (**required** — static import)
- `users/css/sc-call.css`, hooks in `app.js`, `live-bridge.mjs`

**Audit finding — sync script:**

- `scripts/sync-sarah-app-ux-from-users.mjs` copies `sarah-call.mjs` but **not** `sarah-call-realtime-usage.mjs`
- `prototype/sarah-app-ux/` deploy path would **break** Call module until sync list updated

## 10. Tests executed (this audit)

```bash
node test/personal-sarah-voice-routes.test.mjs   # OK
node test/sc-03-sarah-call.test.mjs                # OK
node test/sc-01g-sarah-call-usage.test.mjs         # OK
node test/sc-01g1-sarah-call-realtime-usage.test.mjs # OK
```

**Not run in this audit:** full hybrid suite, Firestore rules integration, WebRTC E2E, manual phone duplex.

## 11. Open SC-01 acceptance gaps (unchanged)

1. Live Personal + Company duplex call UAT (production or staging).  
2. Provider usage E2E: `response.done` → `/end` → `usageSummary.provider_reported` on real call.  
3. Realtime **tool sideband** / permission-enforced tools (§8 SC-01 brief).  
4. Company staff / portal call model (if product requires).  
5. OpenAI session teardown / runaway session observability.  
6. Firestore explicit `calls` rule (optional hardening).  
7. Enable home Call UI + Netlify deploy + sync fix for `sarah-call-realtime-usage.mjs`.

## 12. Recommended actions before authorising deploy

| Priority | Action | Owner |
|----------|--------|-------|
| P0 (Netlify) | Add `js/sarah-call-realtime-usage.mjs` to `sync-sarah-app-ux-from-users.mjs` | Cursor on Spencer OK |
| P0 (Railway) | Deploy from reviewed commit or explicit path list including new `services/sarah/call/*` files | Spencer authorises |
| P1 | Spencer UAT checklist: dev flag, duplex call, `/end` payload, history, consent withheld/granted | Spencer |
| P2 | Commit SC-01 bundle (when authorised) without unrelated dirty tree | Spencer |

## 13. Sign-off statement

**SC-01H audit complete.** Local implementation is **coherent and test-backed** for the implemented slice. **Production acceptance** and **provider-reported usage E2E** remain **explicitly pending**. No deployment performed during this audit.