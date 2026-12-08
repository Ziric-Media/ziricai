# SL-02 — Sarah Learning UX design (for Product Owner approval)

**Programme:** Sarah Learning (SL)  
**Milestone:** SL-02 — Visual and interaction design baseline  
**Status:** **Accepted** — Spencer 2026-12-08 (SL-05 UI / SL-03 may proceed per programme; SL-04 engine in parallel as scoped)  
**Depends on:** [SL-01_PRODUCT_AND_ARCHITECTURE.md](./SL-01_PRODUCT_AND_ARCHITECTURE.md) (Accepted 2026-12-08)  
**Inputs:** Astra product vision, SL-01 naming (Learning / Learn / Study), existing Sarah App design system (`users/css/design-system.css`, `users/css/app.css`)

> This document is the **UX source of truth** for SL-03+ implementation. Figma or mockups may mirror it; **PO sign-off on this file** unlocks production Learning UI (not engine-only work).  
> **No SL-04 production UI** until this document status is **Accepted**.

---

## 1. SL-02 scope and boundaries

| In scope | Out of scope |
|----------|----------------|
| Screen layouts, flows, copy, component behaviour, a11y notes | SL-03 curriculum ingest, SL-04 orchestrator code |
| Navigation: Learning home pillar, Sarah Learn, Study placement | Sarah Call UI |
| Learn chat affordances (phase chip, exercise card, integrity toasts) | Changes to PSI-07 voice implementation |
| Educare **UX placeholders** and safeguarding gates | Legal DPIA text (PO + counsel) |
| Pilot v1 screens (Grades 8–12) | Full Campus / Career / Applications modules |

**Regression guard:** Personal Sarah **Chat** and **Work Tasks** remain usable. Existing **voice note** and **Listen** controls unchanged. Sarah Study **workspace** layout may evolve but must keep task lifecycle parity with ST-UX-01.

---

## 2. Product naming in UI (from SL-01)

| User-visible name | Where it appears |
|-------------------|------------------|
| **Sarah Learning** | Drawer, home card, panel title, marketing kicker |
| **Sarah Learn** | “Talk to Sarah”, tutor session header, Learn-specific chat entry |
| **Sarah Study** | Programme hub only — “Study programmes”, assignment lists |

**Never label Study as a separate “AI” or “assistant”.** Copy pattern: *“Sarah will guide you”* (one Sarah).

---

## 3. Global navigation

### 3.1 New surfaces

| Surface | Mechanism | Notes |
|---------|-----------|--------|
| **Learning home** | `data-ms-panel="learning"` | Primary pillar |
| **Sarah Learn** | Full-width chat within Learning panel **or** dedicated `data-view="learn"` thread | Shares composer + PSI-07 |
| **Sarah Study** | Nested under Learning; `stStudyRoot` inside Learning panel | Not on Tasks chooser as peer to Work (see U2) |

### 3.2 Entry map

```mermaid
flowchart LR
  subgraph entries [Entry points]
    HC[Home card Sarah Learning]
    DR[Drawer Sarah Learning]
    MS[My Subjects quick topic]
  end
  LH[SL-UX-01 Learning home]
  LN[SL-UX-03 Sarah Learn]
  ST[SL-UX-08 Sarah Study hub]

  HC --> LH
  DR --> LH
  LH --> LN
  LH --> ST
  LH --> MS
  MS --> LN
```

| Entry | Action |
|-------|--------|
| **My Sarah home** — card `Sarah Learning` | Opens Learning home |
| **Drawer** — link **Sarah Learning** (book/graduation icon) | Opens Learning home; positioned **above** Sarah Tasks |
| **My Subjects** — topic row | Opens Sarah Learn with subject + topic prefilled |
| **Notifications** (future) | Deep link to Study workspace or Learn session |
| **General Chat** | Unchanged; optional banner: *“For step-by-step teaching, open Sarah Learn”* (non-blocking, v1 optional) |

**Chat \| Tasks segment (hub header):** Unchanged. **Tasks panel = Work only** after U2. Learning is **not** a third segment (keeps hub simple).

### 3.3 Routing keys (implementation preview)

| Key | Panel / view |
|-----|----------------|
| `home/learning` | Learning home |
| `home/learning/learn` | Sarah Learn (`learningSessionId` in state) |
| `home/learning/subjects` | My Subjects |
| `home/learning/practice` | Practice list |
| `home/learning/progress` | My Progress |
| `home/learning/study` | Sarah Study hub |
| `home/learning/study/:taskId` | Study workspace (existing) |

`msSubmoduleBack` returns to My Sarah **chat home** from Learning home; from Learn chat back goes to **Learning home**.

---

## 4. Product Owner UX decisions (proposed — approve or amend)

| ID | Decision | Proposal |
|----|----------|------------|
| **U1** | Default Learning home greeting | **“What would you like to learn today?”** + optional “Continue [last subject]” chip if profile exists (SL-01 P8) |
| **U2** | Study vs Tasks | **Sarah Study** entered from **Learning home** only; **Tasks** panel **Work-only** + link *“Study programmes live under Sarah Learning”* |
| **U3** | Learn vs general Chat | **Separate Learn surface** under Learning (dedicated session `mode: learning`); general Chat unchanged |
| **U4** | Voice in Learn | Same composer as Chat: **+** attachments, **mic** voice note, **Listen** on Sarah messages — not compulsory |
| **U5** | Phase indicator | Subtle **pedagogy chip** visible during Learn (e.g. “Guided practice”) — tap for plain-language explanation |
| **U6** | Exercise UI | **Card below** Sarah message for practice prompts; sticky **Submit answer** on card |
| **U7** | Integrity refusal tone | Empathetic + redirect: teach / outline / practise — never preachy |
| **U8** | First-time learner | **Profile setup sheet** (grade, curriculum SA CAPS, 1+ subject) before first Learn session if profile empty |
| **U9** | Educare child account | **Not** offered in G8–12 pilot UI; placeholder gate if `safeguardingTier` detects minor (parent flow copy only) |
| **U10** | Colour accent | Learning uses **teal/education** accent `--color-learning` (new token, harmonise with purple Sarah primary) |

---

## 5. Design system alignment

### 5.1 Tokens (add in SL-05 implementation)

| Role | Token |
|------|--------|
| Learning accent | `--color-learning`, `--color-learning-soft` |
| Learn phase chip | `--color-learning-muted` |
| Success / mastery | reuse `--color-success` |
| Integrity notice | `--color-warning` surface |

### 5.2 Typography & spacing

Match existing My Sarah / Study patterns: `st-kicker`, `st-title`, `st-lead`, `ms-knowledge-*` spacing. Learning hero aligns with Study hero (`st-hero--study` → add `sl-hero`).

### 5.3 Component namespace

Prefix **`sl-`** (Sarah Learning), distinct from `st-` (tasks/study) and `sdp-`:

| Class | Use |
|-------|-----|
| `sl-root` | Learning panel root |
| `sl-hero` | Learning home header |
| `sl-tile-grid` | Home action tiles |
| `sl-phase-chip` | Pedagogy phase indicator |
| `sl-exercise-card` | Practice prompt + input |
| `sl-mark-feedback` | Post-attempt feedback |
| `sl-progress-ring` | Topic mastery (simple v1) |
| `sl-integrity-banner` | Homework / assessment notice |

---

## 6. Screen catalogue (v1 pilot)

| ID | Screen | Priority |
|----|--------|----------|
| SL-UX-01 | Learning home | **P0** |
| SL-UX-02 | Learner profile setup / edit | **P0** |
| SL-UX-03 | Sarah Learn (tutor chat) | **P0** |
| SL-UX-04 | Practice (topic list → exercise) | **P0** |
| SL-UX-05 | Attempt feedback (marking) | **P0** |
| SL-UX-06 | My Progress | **P0** |
| SL-UX-07 | My Subjects | **P0** |
| SL-UX-08 | Sarah Study hub (relocated) | **P0** |
| SL-UX-09 | Study workspace | **P0** (existing ST-UX-01, linked) |
| SL-UX-10 | Integrity / misuse messaging | **P0** |
| SL-UX-11 | Educare safeguarding gate (stub) | **P1** |
| SL-UX-12 | My Assessments (full hub) | **P2** post-pilot |
| SL-UX-13 | Study Plan calendar | **P2** |
| SL-UX-14 | Campus (institution) | **P2** |
| SL-UX-15 | Parent progress share settings | **P2** (SL-01 P6) |

---

## 7. Screen specifications

### SL-UX-01 — Learning home

**Purpose:** Anchor pillar; route to Learn, Study, Practice, Progress.

**Layout (mobile-first):**

```
┌─────────────────────────────────────┐
│ [← Home]  Sarah Learning      [≡]   │
├─────────────────────────────────────┤
│ Kicker: Sarah Learning              │
│ H1: Good afternoon, {firstName}    │
│ Lead: What would you like to learn  │
│       today?                        │
│ [ Continue Life Sciences ] (optional)│
├─────────────────────────────────────┤
│ ┌─────────┐ ┌─────────┐             │
│ │ Talk    │ │ My      │             │
│ │ to Sarah│ │ Subjects│             │
│ │ Learn   │ │         │             │
│ └─────────┘ └─────────┘             │
│ ┌─────────┐ ┌─────────┐             │
│ │Practice │ │ My      │             │
│ │         │ │ Progress│             │
│ └─────────┘ └─────────┘             │
├─────────────────────────────────────┤
│ Section: Sarah Study                │
│ Card: Open study programmes →       │
│ Section: Current learning (topics)  │
│  • Mathematics — 3 topics           │
│  • Life Sciences — in progress      │
└─────────────────────────────────────┘
```

**Tiles (2×2):**

| Tile | Subtitle | Destination |
|------|----------|-------------|
| Talk to Sarah | Voice or text tutoring | SL-UX-03 |
| My Subjects | Subjects & grade | SL-UX-07 |
| Practice | Exercises & quizzes | SL-UX-04 |
| My Progress | Strengths & gaps | SL-UX-06 |

**Footer strip:** Sarah Study — *“Revision plans, research assignments, exam programmes”* → SL-UX-08.

**Empty state:** No profile → inline CTA **Set up your learner profile** opens SL-UX-02.

**Signed-out:** Same as other panels — sign-in CTA; no localStorage Learn data for pilot.

---

### SL-UX-02 — Learner profile setup / edit

**Purpose:** Persist grade, curriculum, subjects (SL-01 learnerProfile).

**Fields (v1):**

| Field | Control | Validation |
|-------|---------|------------|
| Education level | Select: High school (pilot default) | Required |
| Grade | Select 8–12 | Required |
| Curriculum | Read-only **CAPS (South Africa)** v0 label | — |
| Subjects | Multi-select chips (Life Sciences, Mathematics, …) | ≥1 |
| Preferred explanation language | Optional select (English default; + Zulu, Afrikaans **explanations** per P3) | Optional |

**Actions:** Save · Cancel  
**Copy:** *“Sarah uses this to pitch lessons at the right level. You can change it anytime.”*

**Educare (SL-UX-11):** If account flagged young learner, **do not show** this form — show parent gate instead.

---

### SL-UX-03 — Sarah Learn (tutor chat)

**Purpose:** Interactive tutoring with pedagogy FSM (SL-01 §7).

**Chrome:**

- Title: **Sarah Learn** · subtitle `{subject} · {topic}` or “General”
- Back → Learning home
- **Phase chip** (`sl-phase-chip`): Diagnosing · Explaining · Guided practice · … (maps to FSM IDs, user-friendly labels)

**Thread:**

- Reuse Personal Sarah message bubbles + markdown
- **Listen** on assistant messages (existing PSI-07)
- User: text, **voice note**, **image** (textbook photo) via existing composer

**Exercise embed (`sl-exercise-card`):** When server sends `learningUi.exercise`:

```
┌─────────────────────────────────────┐
│ Practice question                   │
│ {questionMarkdown}                  │
│ [________________] input / textarea │
│ [ Submit attempt ]                  │
│ Hint: Sarah won’t show the final    │
│ answer until you try.               │
└─────────────────────────────────────┘
```

**Interrupts:** User can send free text anytime (“Wait, explain step 2”) — chip may switch to **Explaining**.

**Session end:** Sarah offers **Reinforce** or **Back to Learning home**; optional **Save to My Progress**.

**Distinct from general Chat:** Learn threads listed under Learning recents (optional v1: single active Learn thread per user).

---

### SL-UX-04 — Practice

**Purpose:** Browse practice by subject/topic; start exercises without full conversational diagnose (shortcut into `practice` integrity context).

**Layout:**

- Tabs or filter: By subject (from profile)
- Topic rows with mastery ring (if data exists)
- Tap topic → SL-UX-03 with `startMode: practice` **or** inline single-question flow

**v1 pilot:** Align topic list with **G10 Life Sciences** seed topics when profile grade=10 and subject includes Life Sciences.

---

### SL-UX-05 — Attempt feedback (marking)

**Purpose:** Show `markResult` after Submit (SL-01 §14).

**States:**

| State | UI |
|-------|-----|
| Correct | Green check; encouraging copy; **Next question** |
| Partial / wrong | `sl-mark-feedback`; Sarah message explains **error type**; **Try again** / **Show next step** (only if policy allows) |
| Blocked (integrity) | Banner: *“For assessed work, Sarah coaches you — she won’t hand in answers.”* |

**Never show:** Full worked solution in `homework_coach` / `formal_assessment` when `mustNotRevealAnswer`.

---

### SL-UX-06 — My Progress

**Purpose:** Learning memory surfaced (SL-01 §10).

**Sections:**

1. **Overview** — subjects studied this week (activity feed link)
2. **Strengths** — topics with high mastery (list)
3. **Needs practice** — weak topics + CTA **Practice**
4. **Recent sessions** — date, subject, topic (no full transcript)

**Privacy footnote:** *“Only you and Sarah see this unless you choose to share summaries.”*

---

### SL-UX-07 — My Subjects

**Purpose:** Registry + entry to Learn.

**Per subject card:**

- Subject name, grade, topic count in progress
- **Learn** button → SL-UX-03 with subject context
- **Manage** → edit profile subjects (SL-UX-02)

**Add subject:** Chip picker from CAPS-aligned list (v1: pilot subjects only).

---

### SL-UX-08 — Sarah Study hub

**Purpose:** Structured programmes (existing `sarah-study.mjs` content, reskinned under Learning).

**Changes from today:**

- Kicker: **Sarah Study** under **Sarah Learning**
- Back nav: **Learning home** (not “Work & study home”)
- Copy emphasises programmes, not tutoring

**Flows unchanged:** Create assignment → categories → form → workspace (SL-UX-09).

**Link:** From assignment detail, **Tutor this topic in Sarah Learn** when `subject` + `topic` present.

---

### SL-UX-09 — Study workspace

**Reference:** [SARAH_TASKS_ST_UX_01.md](./SARAH_TASKS_ST_UX_01.md) — lifecycle, approval, composer.

**Learning-specific additions:**

- Badge showing `autonomy` (Guide / Prepare / Manage)
- Workspace tab or banner: **Open in Sarah Learn** for topic-linked tasks

---

### SL-UX-10 — Integrity messaging patterns

| Scenario | Pattern |
|----------|---------|
| Homework photo | Inline banner above composer: *“Homework help — Sarah will guide you step by step.”* |
| Misuse request | Assistant refusal + CTA **Learn the concept** |
| Formal assessment | Stronger banner + limited hints copy |
| Study task deliverable | Footer on markdown artifact (existing STE integrity footer) |

---

### SL-UX-11 — Educare safeguarding gate (stub)

**When:** `safeguardingTier` ≠ `standard_secondary`

**UI:** Full-screen informative panel — *“Sarah Learn for younger learners needs a parent or educator setup. For school questions, chat with your school’s Sarah.”* CTA → Company Sarah thread if subscribed.

**Pilot:** Design only; G8–12 users never see unless misclassified.

---

## 8. Key user flows

### 8.1 First-time tutor session

```mermaid
sequenceDiagram
  participant U as Learner
  participant LH as Learning home
  participant P as Profile
  participant L as Sarah Learn

  U->>LH: Open Sarah Learning
  LH->>P: Profile missing
  U->>P: Grade 10 + Life Sciences
  U->>LH: Talk to Sarah
  U->>L: Teach me photosynthesis
  L->>L: diagnose → explain → demonstrate
  L->>U: Guided practice card
  U->>L: Submit attempt
  L->>U: Feedback + reinforce
```

### 8.2 Homework photo (integrity)

```mermaid
flowchart TD
  A[User attaches exam page photo] --> B[Integrity banner homework coach]
  B --> C[Sarah asks what they tried so far]
  C --> D[Guided practice FSM]
  D --> E{Policy allows step hint?}
  E -->|yes| F[Next step hint only]
  E -->|no| G[Concept reminder only]
```

### 8.3 Study programme (unchanged logic)

Assign on SL-UX-08 → workspace SL-UX-09 → optional Learn for a milestone topic.

---

## 9. Tasks panel change (Work-only)

**Current:** Tasks chooser Work | Study.

**SL-02 target:**

| Panel | Content |
|-------|---------|
| **Tasks** (`data-ms-panel="tasks"`) | **Work Tasks** only — existing `stWorkRoot` |
| **Learning** (`data-ms-panel="learning"`) | Learning home + Study nested |

**Chooser removal:** Remove Study card from Tasks chooser; replace with single **Work** entry + footnote link:

*“For learning and study programmes, open **Sarah Learning** from Home or the menu.”*

**Migration:** Users with bookmarked Study in Tasks → drawer Learning link.

---

## 10. Accessibility

| Requirement | Implementation |
|-------------|----------------|
| Phase chip | `aria-live="polite"` on phase change |
| Exercise card | Labelled inputs; Submit is explicit button |
| Tiles | Minimum 44px touch targets |
| Colour | Phase and mastery not colour-only — icons + text |
| Listen | Existing PSI-07 screen reader labels |

---

## 11. Copy bank (v1)

| Key | Copy |
|-----|------|
| Learning kicker | Sarah Learning |
| Learn title | Sarah Learn |
| Study kicker | Sarah Study |
| Home lead | What would you like to learn today? |
| Integrity homework | Sarah helps you learn — she won’t do assessed work for you. |
| Tutor close | Nice work today. Your progress is saved in **My Progress**. |

---

## 12. SL-05 implementation mapping (preview only)

| UX | Module / file (proposed) |
|----|--------------------------|
| Panel shell | `users/index.html` `data-ms-panel="learning"` |
| Learning home | `users/js/sarah-learning.mjs` |
| Learn chat UI | `users/js/sarah-learning-chat.mjs` + hooks in `app.js` |
| Study | Reparent `sarah-study.mjs` mount under Learning panel |
| Styles | `users/css/app.css` `.sl-*` |

---

## 13. Verification checklist (Spencer UAT after implementation)

1. Drawer **Sarah Learning** opens Learning home.
2. Home card opens same surface.
3. Profile setup blocks Learn until grade + subject saved.
4. Learn shows phase chip during guided practice.
5. Exercise Submit shows feedback without leaking answer on wrong attempt (homework context).
6. Sarah Study reachable only from Learning home (not Tasks chooser).
7. Work Tasks unchanged from Tasks segment.
8. Voice note + Listen work in Learn composer.
9. Back navigation: Learn → Learning home → My Sarah chat home.

---

## 14. Approval

| Role | Action | Date |
|------|--------|------|
| Spencer (PO) | **Accepted** UX U1–U10 and screen catalogue | 2026-12-08 |
| Astra | Programme alignment sign-off | (optional) |

**Acceptance:** **Done (2026-12-08, Spencer).** SL-03 (curriculum) and SL-05 (client shell) may proceed; SL-04 UI components ship against this spec.

---

## 15. References

- [SL-01_PRODUCT_AND_ARCHITECTURE.md](./SL-01_PRODUCT_AND_ARCHITECTURE.md)
- [SL-00_FOUNDATION_AUDIT.md](./SL-00_FOUNDATION_AUDIT.md)
- [SARAH_TASKS_ST_UX_01.md](./SARAH_TASKS_ST_UX_01.md)
- Existing Study UI: `users/js/sarah-study.mjs`

---

## Document control

| Version | Date | Change |
|---------|------|--------|
| 1 | 2026-12-08 | Initial SL-02 draft for PO review |
| 2 | 2026-12-08 | **Accepted** — Spencer product sign-off |