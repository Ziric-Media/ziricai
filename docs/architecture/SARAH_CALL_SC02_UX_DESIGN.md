# Sarah Call — SC-02 UX Design (approved specification)

**Programme:** Sarah Call  
**Milestone:** SC-02 — Visual UX design for Product Owner approval  
**Status:** **Accepted by Product Owner** (2026-12-07) — SC-03 implementation not authorised until explicit instruction  
**Inputs:** SC-01A–D, Sarah App design system (`users/css/design-system.css`)

> This document is the **approved UX design baseline** for implementation. Figma or other external boards may mirror it; **this file is the programme source of truth** unless PO records an override.

---

## 1. SC-02 scope and boundaries

| In scope | Out of scope |
|----------|----------------|
| Screen layouts, components, copy, motion, a11y | Backend, WebRTC, gateway APIs (SC-03) |
| Entry points, routing behaviour | Changes to Sarah Voice (PSI-07) |
| Calls hub + transcript reader | Portal Sarah / staff UI |
| Company + Personal identity treatment | PSTN dialling |

**Regression guard:** No changes to `personalChatVoiceBtn`, `threadComposeVoiceBtn`, `data-psi-listen`, or `#psiNarrationOverlay` markup or behaviour during SC-03 without explicit regression test pass.

---

## 2. Product Owner decisions locked in SC-02

| ID | Decision | Resolution |
|----|----------|------------|
| U1 | End-call confirmation | **No confirmation** on v1 — single tap ends call (destructive colour on button only) |
| U2 | Remember transcript consent | **Yes** — “Remember my choice” on preflight; revoke under **Profile → Privacy → Call transcripts** |
| U3 | Navigate away during call | **End call** when user leaves call surface (no picture-in-picture v1) |
| U4 | Call from Discover without chat | **Allow** — opens preflight → call; creates/uses company thread link on end summary |
| P2 (duration) | Max call UI | Show warning banner at **80%** of configured max; graceful end at limit (copy in §8) |

---

## 3. Design system alignment

### 3.1 Tokens (use existing CSS variables)

| Role | Token |
|------|--------|
| Call full-screen background | `--color-bg` with gradient overlay (see §4) |
| Personal accent | `--color-primary` / `--color-primary-soft` |
| Company accent | `--color-company` / `--color-company-soft` |
| Surfaces (sheets, cards) | `--color-surface`, `--radius-lg`, `--shadow-lg` |
| Body text | `--color-text`, `--font-size-base` |
| Secondary / status | `--color-text-secondary`, `--type-desc-size` |
| Destructive end | `--color-danger` if defined; else `#dc2626` (add token in SC-03) |
| Success connected | `--color-success` |

### 3.2 Typography

| Element | Style |
|---------|--------|
| Call title (name) | `--type-page-heading-size` / `--type-page-heading-weight` |
| Status line | `--type-section-heading-size` / weight 500 |
| Timer | tabular nums, `--type-page-heading-size`, letter-spacing 0.02em |
| Legal/consent | `--type-desc-size`, max-width 36rem, centred |

### 3.3 Iconography

- Reuse existing SVG icon pattern from `users/js/icons.js` where possible.
- New icons (SC-03): `phone-call`, `mic-off`, `speaker-on`, `speaker-off`, `waveform` (decorative).

### 3.4 Component namespace (implementation preview)

All new UI uses prefix **`sc-call-`** (Sarah Call), not `psi-` or `thread-`:

- `sc-call-overlay` — full viewport call experience  
- `sc-call-preflight` — modal/sheet  
- `sc-call-controls` — mute / speaker / end  
- `sc-call-hub` — history list  

---

## 4. Global navigation

### 4.1 Routes (hash / view proposal)

| Route key | Surface |
|-----------|---------|
| `#calls` or `data-view="calls"` | UX-01 Calls hub |
| In-call overlay | Modal above any view; blocks interaction below |
| `#call-transcript/:callId` | UX-06 reader (or sheet over hub) |

**Menu entry:** Drawer item **Calls** (icon: handset), below **Home**, above **Documents** — badge none.

### 4.2 Entry map

```
Personal chat header ⋮ menu → "Call Sarah"
Company thread header → "Call" text button (not mic icon)
Discover company card (live) → secondary "Call" (U4)
Calls hub FAB optional → "Call Personal Sarah" only (company calls start from company context)
```

---

## 5. Screen specifications

### UX-07 — Entry (Personal)

**Placement:** Personal Sarah thread top bar, overflow menu item + optional prominent **Call** icon (handset outline) **left of** voice-note mic.

```
┌─────────────────────────────────────┐
│ ←  Personal Sarah          ⋮  📞 🎤 │  ← 🎤 = voice note (unchanged)
└─────────────────────────────────────┘
```

- Handset (`📞`) opens UX-02 with `scope=personal`.
- Mic (`🎤`) unchanged voice-note behaviour.

---

### UX-08 — Entry (Company)

```
┌─────────────────────────────────────┐
│ ←  SmileMore Dental        Call ⋮  │
└─────────────────────────────────────┘
```

- **Call** = text button, `--color-company` border pill.
- Company logo 32px circle in call UI header (from Discover card).

---

### UX-02 — Preflight (sheet)

**Presentation:** Bottom sheet on mobile (min-height 55vh); centred card on desktop (max-width 420px).

```
┌─────────────────────────────────────┐
│         Voice call with Sarah       │
│    [Personal Sarah | Company name]  │
├─────────────────────────────────────┤
│  🎙 Microphone access is required.   │
│  We use it only during the call.    │
│                                     │
│  ┌─ Transcript ─────────────────┐  │
│  │ ○ Save a written transcript   │  │
│  │ ○ Don't save transcript       │  │
│  │ ☐ Remember my choice          │  │
│  └───────────────────────────────┘  │
│  We don't keep a recording of this  │
│  call by default.                   │
│                                     │
│  [ Cancel ]    [ Start call ]       │  ← Start disabled until transcript choice made
└─────────────────────────────────────┘
```

**Behaviour:**

- On open: if `navigator.permissions` mic = denied, show inline help + link pattern from voice-note errors.
- **Start call** → UX-03 `connecting`.
- Transcript options are **radio**, no default selected.

---

### UX-03 — Active call (full-screen overlay)

**Layout:** Fixed inset 0; z-index above narration overlay (z-index: 12000 vs narration ~11000 — specify in SC-03).

```
┌─────────────────────────────────────┐
│  ✕ (disabled until ended)            │
│                                     │
│         ┌─────────────┐             │
│         │   Avatar    │  120px      │
│         │  + ring     │             │
│         └─────────────┘             │
│                                     │
│      Sarah is listening…            │  status (live region)
│         Connected · Personal        │  subline (company name if company)
│            04:32                    │  timer
│                                     │
│   ∿∿∿∿ optional waveform ∿∿∿∿       │  reduced motion: static ring only
│                                     │
│   [ Mute ]  [ Speaker ]  [ End ]    │
│                                     │
│  Hint (first call only):            │
│  You can speak anytime, even while   │
│  Sarah is talking.                  │
└─────────────────────────────────────┘
```

#### Identity variants

| Scope | Avatar | Subline |
|-------|--------|---------|
| Personal | `sarah-avatar.svg` | `Connected · Personal Sarah` |
| Company | Company logo or initials | `Connected · {CompanyName}` |

#### Status copy matrix

| State | Status line | Ring animation |
|-------|-------------|----------------|
| `connecting` | Connecting… | Pulse slow |
| `connected` idle | Connected | Soft breathe |
| `listening` | Sarah is listening… | Green/primary ripple inward |
| `sarah_speaking` | Sarah is speaking | Outward ripple |
| `reconnecting` | Reconnecting… | Amber pulse |
| `muted` (user) | You're muted | Mute icon on avatar badge |

#### Controls

| Button | Default | Active | a11y |
|--------|---------|--------|------|
| Mute | Mic icon | Mic-off + filled red tint | `aria-pressed` |
| Speaker | Speaker icon | Highlight when on | `aria-pressed`; hide if unsupported |
| End | Red filled pill “End call” | — | `aria-label="End call"` |

**End:** immediate teardown, navigate to UX-04.

**Interrupt:** No extra UI control; status may flash “Listening…” when barge-in detected.

#### Duration warning

At 80% of server `maxDurationSec`: banner below timer:

> This call will end in about {mm:ss} (fair use limit).

---

### UX-04 — Call ended (summary sheet)

```
┌─────────────────────────────────────┐
│           Call ended                │
│            12:04                    │
│                                     │
│  Transcript saved · View transcript │  if consented + ready
│  — or —                             │
│  No transcript was saved.           │
│                                     │
│  [ Open chat ]  [ Back to Calls ]   │
│  [ Call again ]                     │
└─────────────────────────────────────┘
```

- **Open chat:** deep link personal session or company `conversationId`.
- **Call again:** UX-02 (remembered consent if U2).

---

### UX-05 — Failed

| Code | Headline | Body | Primary |
|------|----------|------|---------|
| `MIC_DENIED` | Microphone blocked | Allow mic in browser settings… | Open help |
| `NETWORK` | Connection lost | Check your internet and try again. | Retry |
| `PROVIDER` | Sarah can't connect right now | Voice calls are temporarily unavailable. Chat still works. | Retry |
| `QUOTA` | Call limit reached | You've used your call time for today. | OK |

Illustration: simple line icon in `--color-primary-soft` circle (SC-03 asset).

---

### UX-01 — Calls hub

```
┌─────────────────────────────────────┐
│ ←  Calls                            │
│ [ All | Personal | Company ]        │
├─────────────────────────────────────┤
│ Today                               │
│ ● Personal Sarah      12:04  ›      │
│ ● SmileMore Dental     4:32  ›      │
│ Yesterday                           │
│ ● Personal Sarah       2:01  ›      │
└─────────────────────────────────────┘
```

**Row:** scope chip (Personal purple / Company blue), title, relative time + duration, chevron.

**Empty state:**

> No calls yet  
> Talk to Sarah in real time — like a phone call, in the app.  
> [ Call Personal Sarah ]

Tap row → UX-04-style detail (or inline expand) with transcript link.

---

### UX-06 — Transcript reader

```
┌─────────────────────────────────────┐
│ ←  Transcript · 7 Dec               │
│  Personal Sarah · 12:04             │
├─────────────────────────────────────┤
│ 00:00  You                          │
│ Can we talk about my meeting?       │
│ 00:08  Sarah                        │
│ Of course. What's on your mind?     │
│ …                                   │
├─────────────────────────────────────┤
│ Computer-generated transcript.      │
│ May contain errors.                 │
│ [ Delete transcript ]               │
└─────────────────────────────────────┘
```

- No play-audio control.
- Delete confirms once (unlike end-call).

---

### UX-09 — Settings (Profile → Privacy)

```
Call transcripts
  Remember whether to save transcripts  [on/off]
  [ Delete all call transcripts ]
```

Explains: transcripts are text only; audio not stored.

---

## 6. Motion and animation

| Element | Motion | `prefers-reduced-motion` |
|---------|--------|---------------------------|
| Avatar ring | 2.5s ease breathe scale 1→1.04 | Static ring colour by state |
| Listening ripple | CSS `@keyframes sc-call-ripple-in` 1.2s loop | Off |
| Speaking ripple | `sc-call-ripple-out` | Off |
| Connecting | Opacity pulse 0.6→1 on status text | Static “Connecting…” |
| Sheet enter | `translateY(100%)→0` 280ms ease-out | Instant show |

Do **not** reuse `psiNarrationAvatarStage.is-speaking` classes for call UI.

---

## 7. Accessibility

| Requirement | Implementation |
|-------------|----------------|
| Focus trap | Preflight + active call overlay trap focus |
| Escape | Esc does **not** end call (prevent accidental) |
| Live region | `#sc-call-status` `aria-live="polite"` |
| Timer | `aria-label="Call duration"` |
| Colour contrast | Status text ≥ 4.5:1 on background |
| Touch targets | Min 44×44px for controls |

---

## 8. Copy deck (v1 English)

### Preflight

- Title: **Voice call with Sarah**
- Mic: **Microphone access is required. We only use it during the call.**
- Transcript opt A: **Save a written transcript**
- Transcript opt B: **Don't save a transcript**
- Remember: **Remember my choice**
- Audio note: **We don't keep a recording of this call by default.**
- CTA primary: **Start call**
- CTA secondary: **Cancel**

### Active call

- Connecting: **Connecting…**
- Connected: **Connected**
- Listening: **Sarah is listening…**
- Speaking: **Sarah is speaking**
- Reconnecting: **Reconnecting…**
- Muted: **You're muted**
- Hint: **You can speak anytime, even while Sarah is talking.**
- End: **End call**

### Ended / hub / errors

See UX-04, UX-05, UX-01 sections above.

### iOS foreground note (banner once per device)

**Keep Sarah open during your call.** Switching apps may pause the call.

---

## 9. Responsive breakpoints

| Breakpoint | Behaviour |
|------------|-----------|
| &lt; 480px | Full-bleed overlay; bottom sheet preflight |
| ≥ 480px | Centered card preflight; max-width 480 overlay content |
| Safe area | `padding-bottom: env(safe-area-inset-bottom)` on controls |

---

## 10. Sarah Voice co-existence (visual diff)

| Feature | Visual | Label |
|---------|--------|-------|
| Voice note | Compose bar mic, red recording state | **Record voice note** |
| Listen | Inline text button on bubble | **Listen** |
| Sarah Call | Handset / **Call** / full-screen overlay | **Call** / **Call Sarah** |

Marketing and in-app help must use this vocabulary.

---

## 11. SC-03 handoff for engineering

| Item | Spec |
|------|------|
| New module | `users/js/sarah-call.mjs` + `users/css/sc-call.css` |
| Mount point | `#sc-call-root` in `index.html` (empty div, hidden by default) |
| State machine | Align with SC-01B lifecycle |
| APIs | SC-01B `/api/sarah-call/*` when implemented |
| Feature flag | `SARAH_CALL_ENABLED` env + `GET /api/sarah-call/config` `enabled` |

---

## 12. SC-02 acceptance checklist (Product Owner)

- [ ] Screen inventory UX-01–UX-09 approved  
- [ ] Personal vs Company identity treatment approved  
- [ ] Preflight consent + “no audio recording” copy approved  
- [ ] Active call layout and controls approved  
- [ ] U1–U4 decisions recorded in §2 accepted  
- [ ] Motion / reduced-motion approach accepted  
- [ ] Sarah Voice regression guard in §1 accepted  
- [ ] Authorisation to proceed to **SC-03 implementation** (separate instruction)

---

## 13. Sign-off

| Role | Name | Date | Result |
|------|------|------|--------|
| Product Owner | Spencer / ZiricAI | 2026-12-07 | **Accepted** |
| Programme | Astra | — | Review at SC-03 brief |

SC-03 may begin only after explicit **implement SC-03** (or equivalent) instruction from the Product Owner.