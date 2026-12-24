# Sarah Call — SC-01B Technical Architecture

**Programme:** Sarah Call  
**Milestone:** SC-01B  
**Status:** Design specification — **technology not finally selected**  
**SC-00 baseline:** Accepted  
**Implementation:** Not authorised

---

## 1. Executive summary

Sarah Call requires a **new real-time audio layer** in addition to existing PSI-07 request/response voice. The leading candidate to **benchmark** is **server-controlled OpenAI Realtime over WebRTC**: Railway authenticates the consumer, creates a provider session, issues **ephemeral** client credentials, maintains a **sideband** control channel for tools/context/transcripts, and bridges intelligence to existing Personal and Company orchestration paths.

**Verified today:** `streamingDuplex: false` in `getPersonalSarahVoiceConfig()` (`services/sarah/personal/psi/personalSarahVoiceService.js`); voice APIs at `/api/personal-sarah/voice/*` (`services/api/personalSarahRoutes.js`); no `RTCPeerConnection` in main application tree (SC-00 **NOT FOUND**).

---

## 2. System context

```mermaid
flowchart TB
  subgraph client [Sarah App PWA]
    CallUI[Sarah Call UI]
    VoiceLegacy[Sarah Voice - voice notes + Listen]
    ChatUI[Personal / Company Chat]
  end
  subgraph railway [Express on Railway]
    Gateway[Sarah Call Gateway]
    PBridge[Personal Intelligence Bridge]
    CRouter[Company Routing Layer]
    PSOrch[personalSarahOrchestrator]
    CRecept[companyReceptionChatService paths]
  end
  subgraph provider [Realtime Audio Provider]
    RT[Speech-to-speech session]
  end
  CallUI -->|HTTPS: start/end/history| Gateway
  CallUI -->|WebRTC audio ephemeral creds| RT
  Gateway -->|sideband WS| RT
  Gateway --> PBridge
  Gateway --> CRouter
  PBridge --> PSOrch
  CRouter --> CRecept
  VoiceLegacy -->|REST transcribe/speak| railway
  ChatUI -->|REST chat| railway
```

**Separation rule:** Sarah Call module (`CallUI` + `Gateway` + provider session) must not modify PSI-07 handlers or voice-note code paths in `users/js/app.js`.

---

## 3. Technology comparison

Evaluation criteria: latency, interruption/barge-in, tool execution security, Personal/Company orchestration fit, cost, mobile WebRTC support, maintainability, Sarah Voice regression risk.

| Option | Description | Latency / interrupt | Tool security | Orchestration fit | Cost | Regression risk |
|--------|-------------|---------------------|---------------|-------------------|------|-----------------|
| **T1. Extend PSI-07** | Chunked MediaRecorder + Whisper + chat + streaming TTS | **Poor** interrupt; multi-hop latency | **Good** (existing HTTP tools) | **Good** reuse | Lower per turn | **High** — conflates Voice and Call UX |
| **T2. Client-led Realtime** | Browser WebRTC to provider; ephemeral token only | **Good** | **Weak** — tools on client or trust boundary blur | **Hard** for Company multi-path | Realtime per-minute | Medium |
| **T3. Server-controlled Realtime** | Railway session + sideband; WebRTC audio to provider | **Good** (provider-native) | **Good** — tools only on Railway | **Good** with explicit bridges | Realtime per-minute | **Low** — separate surface |
| **T4. Mediated SFU** | Self-hosted or third-party SFU + separate STT/LLM/TTS chain | Tunable; more engineering | **Good** if gateway-only | **Good** | Infra + model costs | Low |

### Preliminary recommendation (benchmark, not final selection)

**Prioritise T3** for proof-of-concept: aligns with SC-00 security findings, ephemeral credentials, and server-side tool execution for both Personal (`executePersonalSarahTool`) and Company vertical routers.

**Also benchmark:** T4 subset (Realtime provider vs assembled pipeline) if vendor lock-in or regional latency is unacceptable after PoC.

### Provider alternatives (investigate in SC-03 spike)

| Provider class | Notes |
|----------------|-------|
| OpenAI Realtime API | WebRTC + WebSocket control; transcription events; function calling in session docs |
| Other speech-to-speech APIs | Compare interruption, tool hooks, ZA latency |
| Roll-your-own VAD + streaming STT + LLM + TTS | Higher build cost; maximum control |

**Evidence class:** Provider capabilities — **PARTIALLY VERIFIED** (public documentation); **not verified** in this repo.

---

## 4. Sarah Call Gateway (Railway) — responsibilities

New bounded module (names illustrative): `services/sarah/call/` — **proposed only; not implemented in SC-01**.

| Responsibility | Detail |
|----------------|--------|
| Authentication | `requireConsumerScope()` — same as personal/company chat (`services/auth/consumerAuth.js`) |
| Authorization | Personal: `uid`; Company: `uid` + `companyId` discoverable tenant (`assertCompanyDiscoverableAsync`) |
| Session creation | Create `callId`; bind `scope`, `companyId?`, `conversationId?`, `relatedSessionId?` |
| Provider session | Server calls provider API to create Realtime session |
| Ephemeral credentials | Return short-lived client secret/SDP exchange params — **never** `OPENAI_API_KEY` to browser |
| Sideband channel | WebSocket from Railway to provider for: tool calls, context updates, cancel response (barge-in), transcript events |
| Lifecycle | start, heartbeat, reconnect token, end, duration metering |
| History API | List/get calls for `uid` |
| Consent gate | Reject transcript persistence if consent not recorded |
| Rate limits | Per-uid concurrent calls, daily minutes, abuse throttles |
| Audit | `auditLog` events: `sarah_call.started`, `sarah_call.ended`, `sarah_call.tool`, `sarah_call.failed` |

### Proposed API contract (v0 — subject to PO review)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/sarah-call/sessions` | Body: `{ scope, companyId?, conversationId?, transcriptConsent }` → `{ callId, clientSession, ice? }` |
| POST | `/api/sarah-call/sessions/:callId/heartbeat` | Liveness, duration accounting |
| POST | `/api/sarah-call/sessions/:callId/end` | Teardown, finalize history |
| GET | `/api/sarah-call/history` | Paginated list for consumer |
| GET | `/api/sarah-call/sessions/:callId` | Metadata + transcript if consented |
| GET | `/api/sarah-call/config` | Feature flags, limits, provider health |

**Existing routes untouched:** `/api/personal-sarah/voice/*`, `/api/personal-sarah/chat`, `/api/user-conversations/*`.

---

## 5. Real-time transport (WebRTC evaluation)

### 5.1 Browser responsibilities

- Acquire microphone with same secure-context checks as voice notes (**VERIFIED** pattern in `users/js/app.js` ~5683–5689).
- Establish WebRTC peer connection using gateway-issued session.
- Play remote audio (Sarah speech); handle `speaker` routing where platform exposes it.
- Local VAD indicator (optional UI); provider may supply turn events.
- **Barge-in:** send interrupt/cancel via gateway sideband when user speaks over Sarah.

### 5.2 Server responsibilities

- Map provider transcription events → intelligence bridge (below).
- Map model audio output → downlink (handled by WebRTC to client).
- Enforce max duration timer server-side.
- On disconnect: grace period → `reconnecting` token or end call.

### 5.3 Mobile / PWA (**PARTIALLY VERIFIED**)

| Platform | Risk |
|----------|------|
| iOS Safari | Background mic suspend; screen lock; WebRTC quirks |
| Android Chrome | Generally stronger; still test Bluetooth routes |
| Installed PWA | Same origin; Permissions-Policy `microphone=(self)` (`users/netlify.toml`) |

SC-06 must device-test; SC-01 records need for foreground call UX hint.

---

## 6. Personal Sarah intelligence bridge

### 6.1 Reuse targets (**VERIFIED**)

| Component | Path | Role in call |
|-----------|------|--------------|
| Orchestrator | `services/sarah/personal/personalSarahOrchestrator.js` | Turn-level intelligence |
| Session store | `personalSarahSessionStore.js` | Persist call-linked session messages |
| Context | `personalSarahContext.js` | System prompt, MK, tools policy |
| Tools | `personalSarahTools.js` | Server-only execution via sideband |
| Auth | `requireConsumerScope` | Gateway guard |
| Quota | `reserveConsumerChatTurn` / new `reserveCallMinutes` | **Proposed** separate meter |

### 6.2 Bridge design (proposed)

**Do not** run full chat HTTP request per audio frame.

1. **Turn aggregation:** Provider end-of-turn or VAD-final transcript → single `userText` segment.
2. **Bridge invocation:** Internal function `runPersonalSarahCallTurn({ uid, sessionId, userText, callId, toolBudget })` extracted from orchestrator loop (SC-03 refactor) — returns `{ assistantText, toolEvents?, shouldSpeak }`.
3. **Speech output:** Either provider speaks via Realtime voice **or** text injected into Realtime session as assistant message — PoC decides; avoid double TTS paths.
4. **Session linkage:** `call.relatedSessionId` created or reused; append messages to `personalSarah/{uid}/sessions` for chat link-back.
5. **Tool bounds:** Max tool rounds per call turn (stricter than chat during latency-sensitive speech); timeout 8–15s per tool round (tunable).
6. **Reply polish:** `polishPersonalSarahReply` (`personalSarahConversationVoice.js`) applies to **stored transcript**, not necessarily to spoken audio phrasing.

### 6.3 Anti-patterns

- Duplicate Personal Sarah system prompts in gateway-only copy.
- Client-side tool execution.
- Sharing Personal session with Company call context.

---

## 7. Company Sarah routing architecture

### 7.1 Routing principle

**Mirror chat routing** for each finalized user utterance on the call.

**Verified entry:** `sendCompanySarahMessage(uid, companyId, message, profile, options)` (`companyReceptionChatService.js`).

### 7.2 Decision tree (proposed `runCompanySarahCallTurn`)

```
Input: uid, companyId, conversationId, userText, attachments=[]
1. Safety: consumerSafetyDetectionService (as chat)
2. Ensure thread: ensureCompanyChatThread
3. Branch (same order as chat):
   - shouldRunAutomotiveSalesChat → runCompanySarahAutomotiveTurn
   - shouldRunDentalReceptionChat → runCompanySarahDentalTurn
   - shouldRunCollegeReceptionChat → runCompanySarahCollegeTurn
   - shouldRunEducareSchoolChat → runCompanySarahEducareTurn
   - shouldRunSachAccountingChat → runCompanySarahSachAccountingTurn
   - else → buildCompanyReceptionContext + retrieveAgentKnowledgeContext + handleSarahChat
4. Append user/assistant messages to user conversation store
5. Return spoken reply text to Realtime session
```

**Evidence:** Vertical imports and `handleSarahChat` fallback at lines 280–400 (`companyReceptionChatService.js`) — **VERIFIED**.

### 7.3 Portal vs consumer

| Path | Auth | Sarah Call |
|------|------|------------|
| Sarah App company chat | `requireConsumerScope` | **In scope** |
| Portal `sarahOrchestrator` surfaces | Portal/staff auth | **Out of scope** |

### 7.4 Company Realtime persona

Use tenant display name, reception prompt, and KB snippets already in `buildCompanyReceptionContext` / vertical prompts — **no new fictional persona per call**.

---

## 8. Interruption and turn-taking

| Mechanism | Owner |
|-----------|-------|
| Provider cancel current response | Sideband `response.cancel` or equivalent |
| User speech during Sarah output | Provider VAD + client uplink remains active |
| UI feedback | `sarah_speaking` → `listening` on interrupt event |

**NOT FOUND** in repo today — **new** integration work.

Fallback if provider interrupt weak: duck Sarah audio + queue user turn (PO accepts degraded UX? — document in SC-02).

---

## 9. Session lifecycle (technical)

```text
CREATED → PROVIDER_CONNECTING → ACTIVE → (RECONNECTING)* → ENDING → CLOSED
                                              ↓
                                           FAILED
```

| Phase | Server actions |
|-------|----------------|
| CREATED | AuthZ, consent record, allocate callId |
| PROVIDER_CONNECTING | Provider session + ephemeral creds |
| ACTIVE | Heartbeats, duration meter, tool bridges |
| RECONNECTING | Optional reissue creds within TTL |
| ENDING | Cancel provider session, finalize transcript buffer |
| CLOSED | Write history index, audit |

---

## 10. Failure recovery

| Failure | Response |
|---------|----------|
| Provider 5xx on create | `failed` + retry CTA |
| Mid-call provider drop | Reconnect window 30–60s (tunable) |
| Bridge tool error | Spoken safe fallback string |
| Client backgrounded (iOS) | Policy: pause or end — SC-02 UX |

---

## 11. Scalability and reliability

| Topic | Approach |
|-------|----------|
| Stateful sessions | Gateway instances sticky or externalize call state to Firestore/memory store |
| Concurrent calls per user | Limit 1 (recommended v1) |
| Provider rate limits | Backpressure + queue message at `connecting` |
| Observability | Structured logs with `callId`, `uid`, `scope`, `companyId` |

---

## 12. Sarah Voice regression protection

| Protected capability | Verification | Proposed regression |
|---------------------|--------------|---------------------|
| Voice notes | `toggleThreadVoiceRecording`, MediaRecorder | E2E: record → transcribe → send |
| Listen | `data-psi-listen`, `/voice/speak` | API mock + button smoke |
| TTS narration overlay | `openPsiNarrationPlayer` | Play/pause/close |
| Chat | personal + company POST | Existing acceptance tests |

Sarah Call code must live in **separate** JS module(s) (e.g. `users/js/sarah-call.mjs` — **proposed path only**) and separate routes under `/api/sarah-call/*`.

---

## 13. Evidence table (SC-01 verified references)

| Finding | Path | Status |
|---------|------|--------|
| No duplex flag | `personalSarahVoiceService.js` → `streamingDuplex: false` | VERIFIED |
| Voice REST | `personalSarahRoutes.js` mount lines | VERIFIED |
| Personal orchestrator | `personalSarahOrchestrator.js` | VERIFIED |
| Company router | `companyReceptionChatService.js` | VERIFIED |
| Consumer auth | `consumerAuth.js` | VERIFIED |
| No WebRTC | repo search main tree | NOT FOUND |
| PSI-07 scope | `PSI-02-08_IMPLEMENTATION_STATUS.md` | VERIFIED |
| Production deploy parity | — | UNKNOWN (outstanding) |

---

## 14. Unresolved technical questions (for SC-03 spike)

1. Realtime voice identity: single global Sarah voice vs per-tenant TTS voice for Company.
2. Whether assistant speech is **native Realtime audio** or **gateway TTS injection** for Company verticals with long tool latency.
3. Firestore vs memory store for active call state on Railway multi-replica.
4. Exact ephemeral credential API shape per provider version.
5. Transcript stream: provider events only vs merge with bridge assistant text.

---

## 15. Proposed implementation sequence (post SC-02 approval)

| Phase | Deliverable |
|-------|-------------|
| SC-03 | Gateway skeleton + Personal Realtime PoC |
| SC-04 | Personal bridge + history + consent |
| SC-05 | Company router + vertical smoke tests |
| SC-06 | Mobile, privacy, load, cost meter |
| SC-07 | Pilot release behind feature flag |

**No code until SC-02 UX gate per programme.**