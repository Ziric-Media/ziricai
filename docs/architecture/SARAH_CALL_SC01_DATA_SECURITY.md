# Sarah Call — SC-01C Data and Security Specification

**Programme:** Sarah Call  
**Milestone:** SC-01C  
**Status:** Design specification — **no Firestore or production changes authorised**  
**SC-00:** Accepted

---

## 1. Purpose

Define how Sarah Call data is owned, stored, accessed, consented, retained, and audited for **Personal Sarah** and **Company Sarah**, while:

- Never exposing permanent provider API keys to the browser (**Locked**).
- Separating Personal and Company intelligence boundaries (**Locked**).
- Storing transcripts only with consent; **not** retaining raw call audio by default (**Locked**).

---

## 2. Threat model (summary)

| Threat | Mitigation direction |
|--------|----------------------|
| Stolen long-lived API key in client | Ephemeral session credentials only; gateway holds secrets |
| Cross-user call/transcript access | All reads scoped by `uid`; company rows also `companyId` + discoverability |
| Cross-tenant company data leak | Company bridge passes only resolved tenant context for **that** `companyId` |
| Personal memory exposed on company call | Separate `scope`; no shared session IDs across scopes |
| Transcript without consent | Server refuses persist; client cannot write transcript directly |
| Call abuse / cost burn | Rate limits, max duration, concurrent call caps |
| Replay of session credentials | Short TTL; bind to `callId` + `uid` hash |
| Tool escalation on spoken prompt injection | Same tool policies as chat; server-side only |

---

## 3. Authentication and authorization

### 3.1 Consumer authentication (**VERIFIED**)

| Layer | Implementation reference |
|-------|-------------------------|
| Token | Firebase ID token Bearer on `/api/*` |
| Profile gate | `requireConsumerScope()` requires `userProfiles/{uid}` (`services/auth/consumerAuth.js`) |
| Sarah Call | **Same guard** on all `/api/sarah-call/*` routes (proposed) |

### 3.2 Authorization matrix (proposed)

| Resource | Who may read | Who may write |
|----------|--------------|---------------|
| Personal call `callId` | `uid` owner | Gateway service account on behalf of owner |
| Company call `callId` | `uid` participant; tenant audit role (future) | Gateway |
| Transcript blob | `uid` owner if consent | Gateway only |
| Provider session | Gateway only | Gateway only |

### 3.3 Company Sarah

| Check | Reference pattern |
|-------|-------------------|
| Company discoverable | `assertCompanyDiscoverableAsync(companyId)` (`companyReceptionChatService.js`) |
| Conversation belongs to user | `getUserConversationById(uid, …)` / `openUserConversation` |
| Not portal staff session | Reject portal cookies on consumer call routes |

**Portal Sarah** (`sarahOrchestrator.js` with portal surfaces) — **excluded** from Sarah Call v1.

---

## 4. Proposed call data model

> **Design only.** Creating collections or indexes is **SC-03+** after PO approval.

### 4.1 Identifiers

| Field | Description |
|-------|-------------|
| `callId` | Opaque, server-generated (`call_` + uuid fragment) |
| `scope` | `personal` \| `company` |
| `uid` | Firebase consumer uid (owner) |
| `companyId` | Required when `scope=company` |
| `conversationId` | User↔company thread id (`userConversationService.js`) |
| `relatedSessionId` | Personal Sarah session id when linked |
| `providerSessionId` | Provider reference (not client-visible in v1 UI) |

### 4.2 Lifecycle fields

| Field | Type | Notes |
|-------|------|-------|
| `status` | enum | `connecting`, `active`, `reconnecting`, `completed`, `failed`, `interrupted` |
| `startedAt` | ISO | When media considered connected |
| `endedAt` | ISO | Teardown complete |
| `durationSec` | int | Server-measured active time |
| `failureCode` | string? | Normalized error |
| `reconnectCount` | int | Abuse signal |

### 4.3 Consent and transcript

| Field | Description |
|-------|-------------|
| `transcriptConsent` | `granted` \| `declined` |
| `consentAt` | ISO timestamp |
| `consentVersion` | Policy version string |
| `transcriptStatus` | `none` \| `pending` \| `ready` \| `withheld` |
| `transcriptStoragePath` | Internal pointer if consented |

**Rule:** If `transcriptConsent !== granted`, `transcriptStoragePath` must be null and APIs return metadata only.

### 4.4 Audio retention

| Asset | Default policy |
|-------|----------------|
| Raw call audio (uplink/downlink recordings) | **Do not persist** |
| Provider-side logging | Treat as subprocessor; minimise retention in provider settings (ops) |
| Voice note blobs (Sarah Voice) | Unchanged — `chatMediaService` / attachment flows (**separate programme**) |

---

## 5. Storage layout (proposed)

### 5.1 Personal calls

```
personalSarah/{uid}/calls/{callId}
  → document: metadata + consent + duration + relatedSessionId
personalSarah/{uid}/calls/{callId}/transcript (subcollection or single doc)
  → segments: { ts, role, text }  // only if consented
```

Aligns with existing root `PERSONAL_SARAH` (`services/database/schema.js`).

### 5.2 Company calls (dual visibility)

**Consumer index (required for Calls hub):**

```
personalSarah/{uid}/callIndex/{callId}   // denormalized list row for UI
  scope, companyId, companyName, startedAt, durationSec, transcriptAvailable, conversationId
```

**Tenant audit / compliance (optional v1, recommended SC-05):**

```
companies/{companyId}/sarahAppCalls/{callId}
  uid (hashed or pseudonymized per policy), durationSec, startedAt, transcriptRef?
```

**Do not** store full Personal Sarah memories under tenant path.

### 5.3 Link to chat

| Scope | Link target |
|-------|-------------|
| Personal | `relatedSessionId` → `personalSarah/{uid}/sessions/{sessionId}` |
| Company | `conversationId` → user conversation messages |

---

## 6. Transcript consent UX (requirements → SC-01D)

| Step | Requirement |
|------|-------------|
| Disclosure | Plain language: transcript text may be saved; **audio is not kept** by default |
| Action | Explicit grant/decline before `connecting` |
| Withdrawal | Post-call delete transcript (v1) — PO confirm in SC-02 |
| Audit | Log `sarah_call.consent` with `grantId` optional tie-in to consent framework |

**Existing:** `consentGrantService.js` handles network enquiry scopes — **NOT FOUND** for `sarah_call_transcript` scope. **Proposed:** extend with new scope or parallel `callConsent` record on call doc (PO choice in SC-02).

---

## 7. Retention and deletion

| Data class | Proposed retention | Deletion |
|------------|-------------------|----------|
| Call metadata (no transcript) | 24 months or user account lifecycle | User “delete call history” |
| Transcript (consented) | Same as metadata unless law requires longer | Delete transcript + metadata on user request |
| Ephemeral provider logs | Provider minimum | N/A (ops) |
| Audit events | Platform standard (e.g. 12–24 months) | Compliance-driven |

**Locked:** No default raw audio retention.

---

## 8. Audit events (proposed)

| Event | Payload (minimum) |
|-------|-------------------|
| `sarah_call.consent` | uid, callId, granted, consentVersion |
| `sarah_call.started` | uid, scope, companyId?, callId |
| `sarah_call.ended` | callId, durationSec, status |
| `sarah_call.tool` | callId, toolName, success (no PII in tool args in log) |
| `sarah_call.failed` | callId, code |
| `sarah_call.transcript_persisted` | callId, segmentCount |

Use existing `auditLog()` pattern (`consumerAuth.js`, company chat).

---

## 9. Rate limits and cost controls

### 9.1 Existing patterns (**VERIFIED**)

- `authRateLimit` on personal Sarah routes (`personalSarahRoutes.js`)
- Chat quota: `reserveConsumerChatTurn` (personal chat)

### 9.2 Proposed call metering

| Control | Purpose |
|---------|---------|
| `maxConcurrentCallsPerUid` | 1 (v1) |
| `maxDurationSecPerCall` | Configurable; PO sets after cost pilot |
| `maxCallMinutesPerDayPerUid` | Fair use |
| `maxCallMinutesPerMonthPerUid` | Entitlement tier hook (RS02) |
| Provider spend alert | Railway ops dashboard |

**Cost model note:** Realtime billed per connection time + model; record **estimated cost per call** in metrics for SC-06.

---

## 10. Tool execution permissions

| Scope | Rule |
|-------|------|
| Personal | Only `executePersonalSarahTool` allowlist; same financial/external gates as chat |
| Company | Only tools available to active vertical / `handleSarahChat` registry |
| Cross-scope tools | **Forbidden** — e.g. Personal MK tools on company call |

Human takeover (deferred): architecture reserves `ownershipState` hook compatible with `handoverStateService.js` — no v1 behaviour.

---

## 11. Privacy (GDPR-style principles)

| Principle | Sarah Call application |
|-----------|------------------------|
| Purpose limitation | Transcripts for user review, not marketing |
| Data minimisation | Text segments only; no audio |
| Access control | Consumer can read own; export TBD (P4) |
| Integrity | Server-authored transcript records |

---

## 12. Security testing checklist (for SC-06)

- [ ] User A cannot GET user B `callId`
- [ ] Company call with forged `companyId` rejected
- [ ] Transcript API 404 or metadata-only when consent declined
- [ ] Browser devtools: no `OPENAI_API_KEY`
- [ ] Ephemeral token reuse after `end` rejected
- [ ] Personal session id not accepted on company call bridge

---

## 13. Evidence references

| Topic | File | Status |
|-------|------|--------|
| Personal Sarah collections | `services/database/schema.js` | VERIFIED |
| Consumer auth | `services/auth/consumerAuth.js` | VERIFIED |
| Company discoverability | `companyReceptionChatService.js` | VERIFIED |
| User conversations backend | `userConversationService.js` | VERIFIED |
| Consent grants (network) | `consentGrantService.js` | VERIFIED (different scope) |
| Call collections | — | NOT FOUND (proposed) |

---

## 14. Open decisions (PO / SC-02)

| ID | Topic |
|----|-------|
| D1 | Use `consentGrantService` new scope vs call-embedded consent only |
| D2 | Tenant-visible transcript copy for company compliance |
| D3 | Pseudonymization of `uid` on `companies/.../sarahAppCalls` |
| D4 | Initial numeric duration and daily minute caps |