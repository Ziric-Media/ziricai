# Sarah Call — SC-01 Live Calling Implementation

**Programme:** ZiricAI — Sarah Call  
**Milestone:** SC-01 — Live Calling Implementation  
**Authorisation:** Implementation in dev/local — **production deployment not authorised**  
**Baseline UI:** SC-00 / SC-03 approved screens (`users/js/sarah-call.mjs`) — do not redesign  
**Status (2026-12-31):** SC-01A complete; SC-01B–G partially satisfied via SC-03; gaps tracked below

## Mission summary

Sarah Call is a **live, two-way** in-app voice conversation with Personal or Company Sarah using **OpenAI Realtime** (WebRTC). It is **not** Sarah Voice (PSI-07 voice notes / Whisper / TTS).

## Architecture (as implemented)

```
Browser (users/js/sarah-call.mjs)
  │  WebRTC offer SDP + mic
  ▼
Railway — /api/sarah-call/* (consumer auth)
  │  sarahCallService.startSarahCall
  │    ├─ scope + consent + call record (sarahCallStore)
  │    ├─ instructions (sarahCallInstructions)
  │    └─ negotiateRealtimeCall → OpenAI POST /v1/realtime/calls
  │         (server-held OPENAI_API_KEY; answer SDP only to client)
  ▼
OpenAI Realtime (server_vad, audio in/out, oai-events data channel)
```

| Concern | Owner |
|--------|--------|
| Authentication | Firebase consumer token → `requireConsumerScope()` |
| Session / call ID | Server (`sarahCallStore`) |
| Provider secret | Server env `OPENAI_API_KEY` only |
| Transcript persistence | Server on `/end`; segments from client only if `transcriptConsent === granted` |
| Call history | Server API `GET /api/sarah-call/history` (not direct Firestore from client) |

**Sarah Live:** In this repo, “Sarah Live” consumer bridge (`users/js/live-bridge.mjs`) proxies Sarah Call to Railway. Realtime negotiation is **`sarahCallRealtimeService.js`** — there is no separate duplicate Realtime stack to wire.

## SC-01A — Implementation inventory

### 1. Already implemented and reusable

| Area | Paths / notes |
|------|----------------|
| Approved Call UI | `users/js/sarah-call.mjs`, `users/css/sc-call.css`, `#sc-call-root` in Sarah app HTML |
| UI wiring | `users/js/app.js` — `bindSarahCallUi`, `sarahCallHooks` → `SarahLive.*` |
| Consumer API client | `users/js/live-bridge.mjs` — config, start, heartbeat, end, history, detail |
| API routes | `services/api/sarahCallRoutes.js` mounted from `services/api/app.js` |
| Session orchestration | `services/sarah/call/sarahCallService.js` |
| OpenAI Realtime negotiate | `services/sarah/call/sarahCallRealtimeService.js` — multipart SDP, model fallbacks via `getRealtimeModelCandidates()` |
| SDP normalisation | `services/sarah/call/sarahCallSdp.js` + client mirror |
| Config / flags | `services/sarah/call/sarahCallConfig.js` — `SARAH_CALL_ENABLED`, max duration, voice |
| Persistence | `services/sarah/call/sarahCallStore.js` — memory + Firestore `personalSarah/{uid}/calls/{callId}` |
| Stale / abandoned cleanup | `isCallSessionStale`, replace active call, client `/end` on connect failure |
| Instructions (discipline + company reception) | `services/sarah/call/sarahCallInstructions.js` |
| Personal session link | `getOrCreatePersonalSarahSession` on personal calls |
| Company conversation link | `openUserConversation` + `assertCompanyDiscoverableAsync` |
| Transcript consent UX | Preflight radios + remember; server `consentAt`, withheld segments when declined |
| Heartbeat + max duration | `heartbeatSarahCall` ends with `DURATION_LIMIT` |
| Audit events | `auditLog("sarah_call.started" \| "sarah_call.ended")` |
| Unit tests (store/lifecycle) | `test/sc-03-sarah-call.test.mjs` |
| Programme docs | `SARAH_CALL_RESUME.md`, `SARAH_CALL_SC03_IMPLEMENTATION.md`, SC-00–02 under `docs/architecture/SARAH_CALL_*` |
| HYBRID module id | `HYBRID_MODULE.SARAH_CALL` in `services/ai/hybridModelRouter.js` |

### 2. Partially implemented

| Area | Gap |
|------|-----|
| Personal Sarah intelligence | Realtime session is **instructions-only** (no per-turn orchestrator, no tool sideband). SC-01D: **personal My Knowledge digest** now loaded via `buildPersonalSarahContext` in call instructions (2026-12-31). Tools/actions still chat-only. |
| Company Sarah | Reception context block + sales rules in prompt; **not** full `companyReceptionChatService` / vertical router per utterance (planned SC-04/05). |
| Barge-in / interrupt | Server VAD + prompt discipline; client sends `response.cancel` on user `speech_started` while Sarah speaking (2026-12-31). No automated test. |
| Call history UI | Hub + detail + transcript view in `sarah-call.mjs`; depends on dev flag for entry points. |
| Firestore rules | No explicit `calls` subcollection rule — OK while **server-only** writes/reads via Admin SDK; add explicit deny-by-default rule if client SDK access is ever introduced. |
| Portal / app company staff | No `sarah-call` under `app/` — SC-01 company path is **consumer app → Company Sarah** (discover/chat), not portal workforce dial-in. |
| Provider usage on call record | `providerSessionRef` stored; **no** token/audio usage fields finalised at end. |
| HYBRID usage attribution (SC-01G) | **Implemented:** `finalizeSarahCallUsage` on `/end`, failed negotiate, and max-duration heartbeat. USD estimate only when verified Realtime pricing + reported text tokens. |
| Client usage forwarding (SC-01G.1) | **Implemented (local):** `oai-events` → `response.done` collector; `POST /end` `realtimeUsage`. Not E2E-verified on a live OpenAI session in this environment. |
| Production home entry | `SARAH_CALL_HOME_UI_ENABLED` false unless `?sarahCallDev=1` or `localStorage.sarah_call_dev_ui=1`. |
| E2E / phone UAT | Resume doc notes real-device retest after SDP fixes. |

### 3. Missing (SC-01 acceptance blockers)

| Item | Notes |
|------|--------|
| Backend tool execution sideband | Sensitive tools must not rely on model prompt alone (§8). |
| ~~HYBRID realtime usage finalisation~~ | Addressed in SC-01G (audio cost still unpriced without verified rates). |
| Company tenant RBAC for staff portal calls | If product requires portal users calling Company Sarah, needs separate auth surface (out of current consumer routes). |
| Automated Realtime/WebRTC E2E | Not in repo. |
| Idle timeout beyond max duration | Only max duration via heartbeat; explicit idle policy TBD. |
| Reconnection flow | Client shows failure + retry; limited reconnect session policy. |
| Firestore rules test for calls | If added. |
| Full SC-01 test matrix (§16) | Mostly manual / incremental unit tests. |

### 4. Unsafe or incomplete

| Risk | Mitigation / action |
|------|---------------------|
| Company call auth = discoverable listing only | Acceptable for consumer→business calls; **not** equivalent to `isCompanyMember` staff access. Document scope; add membership check if callers must be staff. |
| Client-built transcript segments | Trusted for UX only; server filters on end. Not a substitute for provider transcript when consent granted — acceptable for SC-01 if labelled “computer-generated”. |
| No usage caps beyond max duration | Heartbeat enforces `SARAH_CALL_MAX_DURATION_SEC`; monitor runaway in SC-01G. |
| Instructions may exceed Realtime limits | Instructions sliced to 12k chars in negotiate. |

### 5. Files that must not change (Sarah Voice boundary)

| Area | Paths |
|------|--------|
| Voice note API | `services/api/personalSarahRoutes.js` voice handlers |
| Voice client | `users/js/live-bridge.mjs` `/api/personal-sarah/voice/*` |
| Voice UI / MediaRecorder flow | Personal Sarah chat voice controls (not `sarah-call.mjs`) |
| Regression tests | `test/personal-sarah-voice-routes.test.mjs`, `test/personal-sarah-conversation-voice.test.mjs` |

Sarah Call must remain on `/api/sarah-call/*` and `users/js/sarah-call.mjs` only.

## API routes (existing)

| Method | Path | Handler |
|--------|------|---------|
| GET | `/api/sarah-call/config` | Public config (enabled, realtimeAvailable, limits) |
| POST | `/api/sarah-call/sessions` | Start — body: `scope`, `sdp`, `companyId?`, `transcriptConsent`, `rememberConsent`, `replaceActive` |
| POST | `/api/sarah-call/sessions/:callId/heartbeat` | Duration + warn + force end at max |
| POST | `/api/sarah-call/sessions/:callId/end` | Finalise; transcript segments if consented |
| GET | `/api/sarah-call/history` | User-scoped list |
| GET | `/api/sarah-call/sessions/:callId` | User-scoped detail |

All routes: `requireConsumerScope()` + rate limit on mutating routes.

## Session lifecycle (implemented)

1. User opens Call (dev flag) → preflight consent.  
2. `POST /sessions` with WebRTC offer.  
3. Server validates scope, creates call row, negotiates Realtime, returns answer SDP (and optional base64).  
4. Client `setRemoteDescription`, heartbeats every 15s.  
5. `oai-events` channel drives UI speaking/listening; optional `response.cancel` on interrupt.  
6. User ends → `POST .../end` with segments if consented.  
7. History via GET APIs.

Unexpected disconnect: client should call `/end` with failure code when negotiate fails after call id issued.

## Data model

Firestore (admin): `personalSarah/{uid}/calls/{callId}`

Fields include: `scope`, `companyId`, `conversationId`, `relatedSessionId`, `status`, `transcriptConsent`, `consentAt`, `durationSec`, `transcriptSegments` (only when granted), `providerSessionRef`, timestamps.

## Environment (Railway — no secrets in repo)

- `OPENAI_API_KEY` — required for `realtimeAvailable`  
- `SARAH_CALL_ENABLED` (default on)  
- Optional: `SARAH_CALL_REALTIME_MODEL`, `SARAH_CALL_VOICE`, `SARAH_CALL_MAX_DURATION_SEC`

## SC-01 stage tracker

| Stage | Status | Notes |
|-------|--------|--------|
| SC-01A Audit | **Done** | This document |
| SC-01B Backend session/security | **Mostly done** (SC-03) | Usage finalisation + idle policy pending |
| SC-01C Realtime connection | **Mostly done** | Barge-in cancel added; reconnect policy thin |
| SC-01D Personal Sarah | **In progress** | Knowledge digest wired; tools not on Realtime |
| SC-01E Company Sarah | **Partial** | Discoverable company + reception prompt |
| SC-01F History/transcripts | **Done** (API + UI) | Consent enforced server-side |
| SC-01G Usage attribution | **Done (local)** | `sarahCallUsage.js`, `pturn_call_*` usage turns, tests |
| SC-01G.1 Provider usage forwarding | **Done (local)** | Client collector + server validation; see below |
| SC-01H Pre-deployment audit | **Done (read-only)** | `SC-01H_PRE_DEPLOYMENT_AUDIT.md` |
| SC-01I Security & deploy readiness | **Partial** | `SC-01I_SECURITY_DEPLOYMENT_READINESS.md` |
| SC-01 acceptance / E2E | **Pending** | Live call + provider usage UAT |

## SC-01G.1 — Realtime provider usage forwarding

### Provider events (OpenAI Realtime, WebRTC `oai-events` channel)

| Event | Used for usage? | Notes |
|-------|-----------------|--------|
| `response.done` | **Yes** | `response.usage` with `input_tokens`, `output_tokens`, `input_token_details`, `output_token_details` |
| `response.completed` | **Yes** | Alias handling same as `response.done` |
| Other UI events (`speech_started`, audio deltas, transcripts) | No | UI/transcript only |

OpenAI documents that each `response.done` usage is **session-cumulative** (later responses include prior turn context). The client collector therefore **does not sum** multiple responses; it keeps the usage snapshot with the highest `total_tokens` and dedupes by `response.id` and `event_id`.

### Client aggregation (`users/js/sarah-call-realtime-usage.mjs`)

- Instantiated per call as `active.realtimeUsageCollector`.
- `ingestRealtimeServerEvent` on each `oai-events` message.
- `toRealtimeUsagePayload()` at hang-up → optional `realtimeUsage` on `POST /api/sarah-call/sessions/:callId/end`.
- If no `response.done` usage was received, **`realtimeUsage` is omitted** (server stays `duration_only`).
- One automatic **retry** of `/end` when the first request errors but usage payload exists (network blip).
- Server module mirror: `services/sarah/call/sarahCallRealtimeUsageCollector.js` (parity asserted in tests).

### Forwarding contract (`POST .../end` JSON)

```json
{
  "failureCode": null,
  "transcriptSegments": [],
  "realtimeUsage": {
    "input_tokens": 132,
    "output_tokens": 121,
    "input_token_details": { "audio_tokens": 13, "text_tokens": 119 },
    "output_token_details": { "audio_tokens": 91, "text_tokens": 30 }
  }
}
```

Alternate root key `providerUsage` is accepted. **Forbidden** client fields (rejected, treated as no usage): `model`, `modelId`, `estimatedProviderCostUsd`, `realtimeModel`, etc.

### Server validation

- `validateSarahCallRealtimeUsageFromBody` — shape, forbidden fields, per-field max `25_000_000`, no negatives.
- Pricing and `realtimeModel` remain from **server call record** only (`estimateRealtimeCostUsd` on verified catalog rows).
- Malformed / out-of-range client usage → **ignored** (`duration_only`), not trusted.
- Audio-only metrics → `provider_reported` with stored audio token counts; **no** USD if text tokens absent or model unverified.
- Idempotent `/end` unchanged.

### Tests

```bash
node test/sc-01g1-sarah-call-realtime-usage.test.mjs
node test/sc-01g-sarah-call-usage.test.mjs
node test/sc-03-sarah-call.test.mjs
```

### Not verified here

- Live WebRTC capture of real `response.done` events against OpenAI production (requires signed-in UAT call).
- Audio **duration** billing type (`usage.type: duration`) — not observed in current collector; would need separate event audit if provider emits it.

## SC-01J — Tool sideband (HTTP)

Server invoke path only (no OpenAI Realtime `tools` on session yet):

- `POST /api/sarah-call/sessions/:callId/tools/invoke` with `toolName`, optional `arguments`, `idempotencyKey`
- Personal → `executePersonalSarahTool`; Company → `executeTool` (public reception) with consumer company auth
- Detail: `docs/architecture/SC-01J_REALTIME_TOOL_ORCHESTRATION.md`

```bash
node test/sc-01j-tool-orchestrator.test.mjs
node test/sc-01i-tool-gateway.test.mjs
```

## Tests

```bash
node test/sc-03-sarah-call.test.mjs
node test/sc-01g-sarah-call-usage.test.mjs
node test/sc-01g1-sarah-call-realtime-usage.test.mjs
node test/sc-01i-company-call-access.test.mjs
node test/sc-01i-realtime-teardown.test.mjs
node test/sc-01j-tool-orchestrator.test.mjs
node test/personal-sarah-voice-routes.test.mjs
```

## Local verification (no production deploy)

1. Run API locally or use Railway with **your** tree (Spencer approval for deploy).  
2. Open Sarah with `?sarahCallDev=1`, sign in, Personal Sarah → Call.  
3. Grant/decline transcript; complete a short call; check history.

See `docs/architecture/SARAH_CALL_RESUME.md`.

## Deployment requirements (not executed under SC-01)

- Sarah Netlify: set `SARAH_CALL_HOME_UI_ENABLED = true` when product authorises home entry.  
- Railway: deploy `services/sarah/call/*` + env.  
- Real-device duplex UAT.

## Known limitations

- No PSTN (deferred).  
- No raw audio archival.  
- Realtime instructions-only; consequential actions should continue in chat.  
- Provider usage/cost on call end not yet recorded.  
- Portal company-staff calling not implemented.

## Remaining acceptance gaps (vs §20)

1. End-to-end Personal + Company calls on **production** — not verified in SC-01 session.  
2. ~~HYBRID `sarah_call` usage finalisation~~ — done locally (SC-01G + SC-01G.1); production E2E pending.  
3. Tool permission enforcement on realtime path.  
4. Full automated security matrix.  
5. Sarah Voice regression — run on each SC-01 merge candidate.

## Distinction: implemented vs deployed vs production-verified

| Layer | State |
|-------|--------|
| Repo implementation | SC-03 + SC-01 incremental (digest, barge-in) |
| Production Sarah UI entry | Hidden (dev flag) |
| Production API | Per last Spencer deploy — may lag local tree |
| SC-01 acceptance | **Not claimed complete** |