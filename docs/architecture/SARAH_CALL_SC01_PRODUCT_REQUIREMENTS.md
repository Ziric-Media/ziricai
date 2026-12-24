# Sarah Call — SC-01A Product Requirements

**Programme:** Sarah Call  
**Milestone:** SC-01A — Product specification  
**Status:** Draft for Product Owner approval  
**SC-00:** Accepted (repository audit, `recovery/sarah-tasks-integration` @ `56d7512`)  
**Implementation:** Not authorised (SC-03+)

---

## 1. Product objectives

Sarah Call enables **continuous, two-way, real-time voice conversation** with Sarah inside the Sarah App—Personal Sarah and Company Sarah—where users can speak naturally, **interrupt** Sarah mid-response, and maintain conversational context across the call.

**Sarah Call is not Sarah Voice.** Sarah Voice (PSI-07) remains turn-based: voice notes, Whisper transcription, chat turns, and per-message Listen/TTS. Sarah Call is a **separate product surface** with its own session lifecycle, UI, and gateway APIs.

### Success criteria (programme level)

Users describe calls as “talking to Sarah,” not “recording a message and waiting.” Programme acceptance requires demonstrated natural dialogue, reliable STT/TTS in real time, low conversational latency, successful interruption, context retention, mute/speaker/end controls, consent-governed transcripts, secure user/tenant isolation, and **no regression** to Sarah Voice or existing chat.

---

## 2. Scope

### In scope (initial release target — subject to SC-02 UX and SC-03 build gates)

| Area | Requirement |
|------|-------------|
| Surfaces | Personal Sarah + Company Sarah (Sarah App consumer auth) |
| Transport | In-app internet audio (WebRTC-class); PSTN excluded |
| History | Dedicated **Calls** history with metadata and links to related chat threads |
| Transcripts | Written transcripts **only with explicit user consent**; not implied by using the call |
| Audio retention | **No raw call audio retained by default** (transcript ≠ recording) |
| Controls | Start/end, mute, speaker/earpiece where OS allows, call duration display |
| Resilience | Reconnection UX for transient network loss; clear failure + retry |
| Intelligence | Reuse existing orchestrators via server bridges (not duplicate Sarah brains) |

### Out of scope (initial release)

| Area | Notes |
|------|-------|
| PSTN / telephone numbers | Deferred |
| Portal staff “Sarah Call” on company portal auth | Consumer app only; not portal JWT surfaces |
| Human takeover during active call | **Deferred**; architecture must allow future hook |
| Hands-free background assistant mode | Future; mobile background limits apply |
| Replacing or merging into Sarah Voice UI | Forbidden |

### Outstanding operational verification (does not block SC-01)

Production parity: reconcile deployed Railway/Netlify builds vs audited commit (`56d7512`) before SC-03 implementation sign-off.

---

## 3. Locked product decisions

| # | Decision | Status |
|---|----------|--------|
| L1 | Launch: Personal Sarah **and** Company Sarah | **Locked** |
| L2 | Call history required | **Locked** |
| L3 | Written transcripts supported with **explicit consent** | **Locked** |
| L4 | Transcript storage ≠ raw audio retention; **no default audio archive** | **Locked** |
| L5 | In-app internet calling only; PSTN excluded | **Locked** |
| L6 | Sarah Voice unchanged (voice notes, Listen, TTS paths) | **Locked** |
| L7 | Personal and Company: separate memory, tools, permissions, tenant context | **Locked** |
| L8 | Company routing preserves industry-specific orchestration paths | **Locked** |

---

## 4. Recommended baseline (PO-approved direction — values TBD in SC-01B/C cost work)

| Topic | Direction | Approval |
|-------|-----------|----------|
| Company voice persona | Existing Company Sarah identity + tenant configuration | **Recommended baseline** |
| Max call duration | Configurable fair-use caps; initial numbers after cost testing | **Recommended** — numeric limits need PO sign-off post-benchmark |
| Transcript UX | Dedicated Calls history; link to related Sarah **conversation** when applicable | **Recommended baseline** |
| Human takeover | Deferred; extensibility required | **Locked deferral** |

---

## 5. User personas and use cases

### 5.1 Personal Sarah

| Use case | User story | Intelligence expectations |
|----------|------------|----------------------------|
| Quick counsel | “Sarah, can we talk about my meeting tomorrow?” | Personal context, MK, reminders, open web as tools allow |
| Hands-busy planning | User interrupts to change topic mid-call | Barge-in; session context updates |
| Follow-up | User opens Calls history and linked chat thread | Same `uid` session lineage where designed |

**Evidence (existing):** Personal chat via `handlePersonalSarahChat` (`personalSarahOrchestrator.js`); sessions under `personalSarah/{uid}/sessions` (`schema.js`).

### 5.2 Company Sarah

| Use case | User story | Routing expectations |
|----------|------------|----------------------|
| Business enquiry | Call SmileMore / school / dealership reception | Same **vertical** path as chat would use |
| Account-specific help | Questions requiring tenant KB | KB via `retrieveAgentKnowledgeContext` / vertical tools |
| Safety | Abuse or policy blocks | Align with `consumerSafetyDetectionService` patterns where applicable |

**Evidence (existing):** `sendCompanySarahMessage` (`companyReceptionChatService.js`) branches to automotive, dental, college, educare, SACH, or default `handleSarahChat` + `aiCoreBridge.js`.

---

## 6. Call lifecycle and states

### 6.1 State machine (product)

| State | User-visible meaning | Entry | Exit |
|-------|----------------------|-------|------|
| `idle` | Not in a call | App open | User starts call |
| `preflight` | Permissions + consent checks | Start tapped | Granted/denied |
| `connecting` | Gateway + audio session establishing | Preflight OK | Connected or failed |
| `connected` | Live call | Media up | End or failure |
| `listening` | Sarah receiving user speech (sub-state of connected) | VAD/user speech | Sarah speaks or pause |
| `sarah_speaking` | Sarah audio playing (sub-state) | Model output | User interrupts or end of turn |
| `reconnecting` | Network blip | Link loss | Restored or failed |
| `ended` | Call complete | User end or remote end | Summary/history |
| `failed` | Unrecoverable error | Any | Retry or dismiss |

Sub-states `listening` / `sarah_speaking` may animate UI without separate backend enums if provider handles turn state—product still requires **interrupt** behaviour.

### 6.2 Call controls (functional)

| Control | Behaviour |
|---------|-----------|
| Start call | From Personal or Company entry; never auto-start mic without action |
| Mute | Stops uplink audio; Sarah may still finish current phrase unless interrupted |
| Speaker | Route playback to speaker vs earpiece where Web Audio / platform APIs allow |
| End call | Clean teardown; persist history row; flush transcript per consent rules |
| Duration | Elapsed mm:ss from `connected` |

---

## 7. Entry points (requirements — detail in SC-01D)

| Surface | Requirement |
|---------|-------------|
| Personal Sarah | Distinct **Call Sarah** entry (not relabelled voice-note mic) |
| Company Sarah thread | **Call** action on company conversation; `companyId` bound for entire call |
| Calls hub | List past calls (personal + company); filter by scope |

Must not replace `personalChatVoiceBtn` / `threadComposeVoiceBtn` voice-note behaviour (`users/index.html`, `users/js/app.js`).

---

## 8. History and transcripts

### 8.1 Call history record (minimum fields)

- `callId`, `scope` (`personal` | `company`)
- `uid` (owner)
- `companyId` + `conversationId` when company scope
- `startedAt`, `endedAt`, `durationSec`
- `status` (`completed`, `failed`, `interrupted`)
- `relatedSessionId` or `relatedConversationId` (link target)
- `transcriptConsent` (`granted` | `declined` | `withdrawn`) + `consentAt`
- `transcriptAvailable` boolean (false if no consent)

### 8.2 Transcript content

- Turn-level or segment-level text with timestamps (design in SC-01C)
- Stored **only** if consent granted at call start or before persistence
- User can view from Calls history; link opens transcript reader
- **No** requirement to store provider raw audio blobs

### 8.3 Consent behaviour

1. Before first call (or first call after policy change): explain transcripts vs audio retention.
2. Per-call or durable preference per PO choice in SC-02—SC-01 recommends **per-call default with remember-my-choice** (PO to confirm in SC-02).
3. Declining consent: call may proceed; history shows metadata only.

---

## 9. Privacy and trust

| Principle | Requirement |
|-----------|-------------|
| Mic access | HTTPS + Permissions-Policy; reuse patterns from voice notes (`users/netlify.toml`, `getUserMedia` guards) |
| Cross-scope leakage | Personal call must not expose company tenant data and vice versa |
| Children / sensitive domains | Company vertical safety rules apply to spoken content as for chat |

---

## 10. Error and recovery scenarios

| Scenario | Product behaviour |
|----------|-------------------|
| Mic denied | Explain; link to browser settings; no call |
| OPENAI/provider unavailable | Actionable error; retry; Sarah Voice chat still works |
| Quota / fair-use exceeded | End or block new calls; chat unaffected |
| Network drop &lt; N seconds | `reconnecting` UI; resume if provider allows |
| Network drop prolonged | End with `interrupted`; history note |
| Company undiscoverable / suspended | Fail fast with clear copy |
| Tool timeout during call | Sarah speaks brief apology; optional retry; no silent hang |

---

## 11. Non-functional requirements

| NFR | Target direction (benchmark in SC-03+) |
|-----|------------------------------------------|
| Latency | Time-to-first-spoken-response competitive with Realtime speech-to-speech |
| Interruption | User can cut off Sarah within provider-supported bounds |
| Cost | Per-minute visibility for operations; configurable caps |
| Accessibility | Screen reader labels for controls; visual state for deaf/hard-of-hearing users (transcript) |

---

## 12. Acceptance criteria (SC-01 product — for SC-07 release gate)

1. Personal and Company calls complete end-to-end on reference devices (iOS Safari, Android Chrome).
2. User can interrupt Sarah during speech in acceptance test script.
3. Mute/unmute and end call work without leaving zombie sessions.
4. Calls history lists calls; transcript visible only when consent granted.
5. Related chat/conversation link resolves correctly per scope.
6. Sarah Voice: voice note → transcribe → chat → Listen unchanged (regression suite).
7. No cross-tenant or cross-user call/transcript access in security tests.
8. No default raw audio retention verified in storage audit.

---

## 13. Dependencies and references

| Document | Role |
|----------|------|
| SC-00 audit (conversation summary) | Baseline facts |
| `SARAH_CALL_SC01_TECHNICAL_ARCHITECTURE.md` | Gateway, bridges |
| `SARAH_CALL_SC01_DATA_SECURITY.md` | Data model, consent |
| `SARAH_CALL_SC01_UX_REQUIREMENTS.md` | Screens and flows |
| `PSI-02-08_IMPLEMENTATION_STATUS.md` | Sarah Voice boundary |

---

## 14. Open product decisions (for SC-02 / PO)

| ID | Question | SC-01 recommendation |
|----|----------|----------------------|
| P1 | Consent: per-call only vs remembered preference | Remember with revoke in Settings |
| P2 | Initial max duration (minutes) | Set after Realtime cost pilot |
| P3 | Company call: show company logo/name on call screen | Yes |
| P4 | Transcript export (PDF/share) | Defer past v1 unless PO prioritises |