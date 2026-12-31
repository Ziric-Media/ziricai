# SC-01I — Security and deployment readiness

**Date:** 2026-12-31  
**Status:** **Partially complete** (local implementation + tests; production UAT pending)  
**Deploy:** **Not authorised** (no Railway / Netlify / git push in this milestone)

## Workstream summary

| # | Workstream | Status | Notes |
|---|------------|--------|--------|
| 1 | Company Sarah membership / consumer authorization | **Done (local)** | See §1 |
| 2 | Realtime session teardown | **Done (local)** | Official hangup API |
| 3 | Tool sideband and permissions | **Superseded by SC-01J** | See `SC-01J_REALTIME_TOOL_ORCHESTRATION.md` |
| 4 | Prototype sync fix | **Done** | `sarah-call-realtime-usage.mjs` in sync list + test |
| 5 | Deployment manifests | **Done** | `docs/deployment/SC-01I_RAILWAY_*_MANIFEST.md` |
| 6 | Testing & documentation | **Done (local)** | See §6 |

**SC-01I tool gap closed in SC-01J** — HTTP sideband orchestrator is local-complete; OpenAI session `tools` + client wiring remain future work.

---

## 1. Company Sarah authorization (consumer app)

**Problem (SC-01H):** Company calls used discoverability alone.

**Implementation:** `services/sarah/call/sarahCallCompanyAccess.js`

Consumer Company Sarah calls require **all** of:

1. `assertCompanyDiscoverableAsync(companyId)` — company publishes consumer channel  
2. `assertNotBlockedByBusiness(uid, companyId)` — business block respected  
3. **At least one** relationship signal:  
   - Existing `userConversations` thread (`getUserConversationByCompany`), **or**  
   - Network relationship `following` / `subscribed` / `connect_requested` / `connected` (`getConsumerCompanyConnection`)

Discoverability **alone** → `403 COMPANY_CALL_NOT_AUTHORIZED`.

Optional `conversationId` must match `getUserConversationById(uid)` and `companyId`.

**Portal tenant membership (`companies/{id}/users/{uid}`)** is **not** the gate for this consumer API surface (portal Company Sarah call is out of scope). Staff calling as consumers still use consumer rules above.

**Tests:** `test/sc-01i-company-call-access.test.mjs`

---

## 2. Realtime session teardown

**Investigation:** OpenAI documents `POST /v1/realtime/calls/{call_id}/hangup` for WebRTC and SIP calls. Call id from `Location` header on `POST /v1/realtime/calls` ([API reference](https://developers.openai.com/api/reference/resources/realtime/subresources/calls/methods/hangup)).

**Implementation:** `services/sarah/call/sarahCallRealtimeTeardown.js`

- `extractOpenAiRealtimeCallId(providerSessionRef)`
- `hangupOpenAiRealtimeCall` — idempotent; treats 404/410 as already ended
- `teardownSarahCallProviderSession(call)` — sets `providerHangupAt` / `providerHangupStatus`

**Invoked from:** `endSarahCall`, max-duration heartbeat path (before usage finalise).

**Fallback when no call id / no API key:** Skip hangup; rely on client WebRTC teardown + existing call row finalisation (documented limitation).

**Tests:** `test/sc-01i-realtime-teardown.test.mjs` (parsing + session config has no `tools`)

---

## 3. Tool sideband and permissions

**SC-01J** implements the server-mediated bridge. Summary:

- Allowlists: `sarahCallToolPolicy.js`
- Orchestration: `sarahCallToolOrchestrator.js` → `executePersonalSarahTool` / `executeTool` (public reception)
- Idempotency + `toolExecutionLog` on the call row

**Still:** No provider `tools` on the Realtime session JSON (`sarahCallRealtimeService.js`). Intelligence during a call is invoked via HTTP `/tools/invoke` (or future client hook), not OpenAI-native tool streaming.

**Tests:** `test/sc-01i-tool-gateway.test.mjs`, `test/sc-01j-tool-orchestrator.test.mjs`

---

## 4. Prototype sync

- `scripts/sync-sarah-app-ux-from-users.mjs` — added `js/sarah-call-realtime-usage.mjs`
- `test/sarah-call-sync-manifest.test.mjs`

---

## 5. Deployment manifests

- [Railway only](../deployment/SC-01I_RAILWAY_ONLY_MANIFEST.md)
- [Railway + Sarah frontend](../deployment/SC-01I_RAILWAY_PLUS_SARAH_MANIFEST.md)

---

## 6. Tests run (2026-12-31, local)

```bash
node test/sc-01i-company-call-access.test.mjs
node test/sc-01i-realtime-teardown.test.mjs
node test/sc-01i-tool-gateway.test.mjs
node test/sarah-call-sync-manifest.test.mjs
node test/sc-03-sarah-call.test.mjs
node test/sc-01g-sarah-call-usage.test.mjs
node test/sc-01g1-sarah-call-realtime-usage.test.mjs
node test/personal-sarah-voice-routes.test.mjs
```

All reported **OK** in SC-01I session.

---

## 7. Unresolved gaps (SC-01 acceptance)

| Gap | Owner / next |
|-----|----------------|
| Live duplex UAT (Personal + Company) | Spencer |
| Provider usage E2E on production | Spencer |
| Realtime tool orchestrator bridge | SC-04 / follow-on |
| Portal staff Company Call + tenant RBAC | Product scope |
| `usage.type: duration` audio billing events | Document only; not collected |
| Multi-replica stale session verification | Railway UAT |

---

## 8. Files created or modified (SC-01I)

| Path | Change |
|------|--------|
| `services/sarah/call/sarahCallCompanyAccess.js` | **New** |
| `services/sarah/call/sarahCallRealtimeTeardown.js` | **New** |
| `services/sarah/call/sarahCallToolGateway.js` | **New** |
| `services/sarah/call/sarahCallService.js` | Authz + teardown |
| `services/sarah/call/sarahCallStore.js` | Hangup fields |
| `services/api/sarahCallRoutes.js` | Tool invoke route |
| `services/network/connectionService.js` | `getConsumerCompanyConnection` |
| `scripts/sync-sarah-app-ux-from-users.mjs` | Sync path |
| `test/sc-01i-*.mjs`, `test/sarah-call-sync-manifest.test.mjs` | **New** |
| `docs/deployment/SC-01I_RAILWAY_*` | **New** |

Sarah Voice paths **unchanged**.

---

## 9. Sign-off

| Layer | State |
|-------|--------|
| SC-01I local implementation | **Partially complete** (tool bridge outstanding) |
| Local automated tests | **Pass** (see §6) |
| Production deployment | **Not performed** |
| SC-01 programme acceptance | **Not declared** |