# Sarah Call — SC-01D UX Requirements

**Programme:** Sarah Call  
**Milestone:** SC-01D — UX requirements (not visual design approval)  
**Status:** Input to **SC-02** visual design gate  
**Implementation:** Not authorised

> Visual treatments, typography, motion, and final layouts are **SC-02**. This document defines screens, states, controls, and behaviour only.

---

## 1. Design principles

| Principle | Implication |
|-----------|-------------|
| Call ≠ Voice note | Distinct entry points; never repurpose mic compose button for calls |
| Presence | Active call UI shows Sarah is “there” (listening / speaking states) |
| Interruptibility | Speaking state must not block user from talking (product + provider) |
| Trust | Consent and “no audio saved” visible before connect |
| Parity | Same control chrome for Personal and Company; **identity** differs (name, avatar, colour) |
| Accessibility | Transcript path for users who cannot rely on audio |

---

## 2. Screen inventory

| ID | Screen / surface | Scope |
|----|------------------|-------|
| UX-01 | Calls hub (history list) | Global (consumer) |
| UX-02 | Call preflight (permissions + consent) | Personal + Company |
| UX-03 | Active call | Personal + Company |
| UX-04 | Call ended summary | Personal + Company |
| UX-05 | Call failed / retry | Personal + Company |
| UX-06 | Transcript reader | Personal + Company |
| UX-07 | Personal entry — Call Sarah | Personal thread / home |
| UX-08 | Company entry — Call on thread | Company conversation |
| UX-09 | Settings — Call preferences (optional v1) | Consent memory, reduce motion |

**Protected (unchanged):** Voice note draft bar, Listen buttons, narration overlay (`psiNarrationOverlay`).

---

## 3. Entry points

### 3.1 Personal Sarah (UX-07)

| Location | Requirement |
|----------|-------------|
| Personal chat header or overflow | **Call Sarah** action |
| Must not replace | `personalChatVoiceBtn` (voice note) — **VERIFIED** separate control in `users/index.html` |

**Copy direction:** “Call Sarah” / “Start a voice call” — not “Voice message.”

### 3.2 Company Sarah (UX-08)

| Location | Requirement |
|----------|-------------|
| Company thread header | **Call** next to chat; shows company name on call screen |
| Context lock | User sees which business they are calling for entire session |

**Evidence:** Company thread compose voice remains voice-note (`threadComposeVoiceBtn`).

---

## 4. Call preflight (UX-02)

Shown after user initiates call, before `connecting`.

| Element | Behaviour |
|---------|-----------|
| Mic permission | If not granted, explain + browser prompt; fail gracefully |
| HTTPS reminder | If insecure context, same message as voice notes |
| Transcript consent | Toggle or two-button **Save transcript** / **Don’t save** with short explanation |
| Audio retention note | “We don’t keep a recording of this call by default.” |
| Primary CTA | Continue to call (only enabled after consent choice recorded) |
| Secondary | Cancel |

**Locked:** Transcript storage requires explicit choice (not pre-checked “save everything”).

---

## 5. Active call (UX-03)

### 5.1 Layout regions

| Region | Content |
|--------|---------|
| Header | Back disabled or confirm-end; scope label (“Personal Sarah” / company name) |
| Status line | Connecting / Connected / Reconnecting / Sarah is listening / Sarah is speaking |
| Timer | Elapsed `mm:ss` while connected |
| Avatar / visual | Sarah presence (SC-02 visual); optional waveform |
| Control row | Mute, Speaker, End call |

### 5.2 States (visual + accessibility)

| State | Status copy (example) | ARIA |
|-------|----------------------|------|
| `connecting` | “Connecting…” | `aria-busy="true"` |
| `connected` + idle | “Connected” | Live region polite |
| `listening` | “Sarah is listening…” | |
| `sarah_speaking` | “Sarah is speaking” | Allow interrupt without extra tap |
| `reconnecting` | “Reconnecting…” | `aria-busy` |
| `muted` | Icon + “Muted” badge | `aria-pressed` on mute |

**Reference concept (not approved design):** Connected · Personal Sarah · 00:04:32 · Mute · Speaker · End call.

### 5.3 Controls

| Control | Interaction |
|---------|-------------|
| Mute | Toggle uplink; persists until toggled |
| Speaker | Toggle output route where supported; hide if unsupported |
| End | Confirmation optional (PO in SC-02); always ends provider session |

### 5.4 Interruption (UX)

No “tap to interrupt” gate when Sarah is speaking — user speech should trigger interrupt (provider-backed). Optional subtle hint first call: “You can speak anytime.”

---

## 6. Call ended (UX-04)

| Element | Behaviour |
|---------|-----------|
| Duration summary | Total time |
| Transcript | Link if consented and ready; else explain withheld |
| Related conversation | **Open chat** deep link (`relatedSessionId` / `conversationId`) |
| Primary | Done / Back to Calls hub |
| Secondary | Call again |

---

## 7. Call failed (UX-05)

| Case | UX |
|------|-----|
| Permission denied | Settings guidance |
| Network | Retry + check connection |
| Server/provider | Retry later; chat still available |
| Quota exceeded | Explain limit; link to subscription if applicable |

---

## 8. Calls hub (UX-01)

| Element | Requirement |
|---------|-------------|
| List rows | Date, duration, Personal vs Company badge, company name if applicable |
| Filters | All / Personal / Company (recommended) |
| Empty state | Explain Sarah Call; CTA to Personal or Discover |
| Row tap | Detail → summary + transcript link + open chat |

**Locked:** Dedicated Calls history (not only buried in chat).

---

## 9. Transcript reader (UX-06)

| Requirement | Detail |
|-------------|--------|
| Access | Only if consent granted |
| Format | Scrollable turn list with timestamps |
| Disclaimer | “Computer-generated transcript; may contain errors.” |
| Audio playback of call | **Not offered** in v1 (no recording) |
| Delete | User can delete transcript (ties to SC-01C retention) |

---

## 10. Personal vs Company identity

| Aspect | Personal | Company |
|--------|----------|---------|
| Title | “Personal Sarah” | `{companyDisplayName}` |
| Subtitle | Optional plan/tier neutral | “Company Sarah” |
| Avatar | Sarah consumer avatar | Company logo if available (Discover card) |
| Intelligence | Personal tone | Tenant reception tone |

**Locked:** No shared memory indicator across scopes.

---

## 11. Mobile and browser

| Topic | Requirement |
|-------|-------------|
| iOS Safari | Foreground call recommended banner if background suspends audio |
| Screen lock | Warn that call may end |
| Orientation | Portrait primary; landscape acceptable |
| Safe areas | Controls above home indicator |
| PWA installed | Same flows as browser |

**Evidence:** `Permissions-Policy` microphone `(self)` on Sarah deploy (`users/netlify.toml`).

---

## 12. Accessibility

| Requirement | Detail |
|-------------|--------|
| Focus order | End → Mute → Speaker logical tab order |
| Labels | All icon buttons named |
| Live regions | Status changes announced |
| Transcript | Readable alternative to audio |
| Motion | Respect `prefers-reduced-motion` for waveforms (SC-02) |

---

## 13. Sarah Voice regression (UX)

| Must remain | Verification |
|-------------|--------------|
| Voice note recording UI | `thread-voice-draft` flows unchanged |
| Listen per message | `thread-listen-btn` unchanged |
| Narration player | `psiNarrationOverlay` unchanged |
| No “Call” label on voice note mic | Icon aria-labels stay “Record voice note” |

Proposed QA script documented in SC-01B §12.

---

## 14. SC-02 handoff checklist

SC-02 designers should deliver:

- [ ] High-fidelity mocks for UX-02–UX-06, UX-07–UX-08
- [ ] Motion spec for listening/speaking
- [ ] Consent copy legal review
- [ ] Error state illustrations
- [ ] Dark/light compatibility with Sarah App design system (`users/css/design-system.css`)

---

## 15. Open UX decisions (SC-02 PO)

| ID | Question | SC-01 suggestion |
|----|----------|------------------|
| U1 | End call confirmation dialog | No confirm for v1 (faster exit) |
| U2 | Remember transcript consent default | Yes, with Settings revoke |
| U3 | Minimize call UI while navigating app | Defer — end call on navigate v1 |
| U4 | Company call from Discover without prior chat | Allow with thread auto-create |