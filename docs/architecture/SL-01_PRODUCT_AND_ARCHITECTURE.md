# SL-01 — Sarah Learning product and architecture specification

**Status:** **Accepted** — Spencer 2026-12-08 (SL-02 UX next; no SL-04 production until SL-02 approval)  
**Date:** 2026-12-08 (revision 2 — product decisions incorporated)  
**Depends on:** [SL-00_FOUNDATION_AUDIT.md](./SL-00_FOUNDATION_AUDIT.md)  
**Programme:** SL (Sarah Learning) — Programme B alongside Sarah Call (Programme A)  
**Audience:** Astra (programme), Spencer (product owner), Cursor (implementation)

---

## 1. Executive summary

**Sarah Learning** is the **main educational product and home experience** inside the **Sarah App**: a personal AI tutor and learning companion that helps learners **understand, practise, improve, and master** what they study.

It is **not** a separate application and **not** a second AI assistant. It extends the existing **Personal Sarah intelligence engine** with a dedicated **Learning layer** (pedagogy, curriculum context, assessment, learning memory) while reusing **Sarah Study** for structured programmes, **STE** for execution, and platform services (MK, SDP, EDU, PSI-07).

**North star:** Sarah must **not** become an assignment-answering machine. She guides learners to understand and complete **their own** academic work.

**Pilot scope (delivery):** South African **Grades 8–12**; curriculum **v0** = manually seeded **Grade 10 Life Sciences** with **3–5 topics**. Generic tutoring applies when no curriculum node matches.

**Architectural scope (permanent):** Data model and curriculum graph must support **primary, secondary, TVET, college, university, postgraduate, and professional / independent** learning without redesign when new levels ship.

**Sarah Call:** Outside Sarah Learning v1. **PSI-07** (voice notes + Listen) is reused **as-is** — no PSI-07 implementation changes required for SL v1.

**UX gate:** **No production Learning implementation** before **SL-02** UX approval.

---

## 2. Product naming (locked — Spencer 2026-12-08)

| Name | What it is | What it is not |
|------|------------|----------------|
| **Sarah Learning** | The complete educational product: home, navigation pillar, and umbrella for all learning capabilities | A separate app or separate AI |
| **Sarah Learn** | The **interactive tutoring** experience (conversation, pedagogy, practice, marking in flow) | Task/programme management |
| **Sarah Study** | **Structured study programmes**: assignments, revision plans, multi-step learning tasks, research programmes (STU + STE) | A competing product or second assistant |

**Rule:** Sarah Study **inherits** Personal Sarah + Learning layer behaviour when tutoring is needed; it does **not** fork a different intelligence stack.

**Home:** Sarah Learning has a **dedicated, easily accessible** section on Sarah App home — a **major pillar**, not a hidden sub-feature of Chat.

---

## 3. Locked product principles

1. **Preserve Personal Sarah intelligence engine** — one orchestrator family; Learning is a layer, not a replacement.
2. **Preserve Chat, Work, and Task** — distinct session surfaces; Learning adds **`learning`** session mode; do not collapse Work into Learning.
3. **Learning sessions own pedagogy** — separate **learning context** (phase, integrity, curriculum node, attempt state) from generic chat turns.
4. **Curriculum informs; Sarah teaches** — objectives from authorised nodes; explanations and exercises are **derived** content.
5. **Integrity by context** — classifier drives what Sarah may say (see §8).
6. **Learning memory is permission-controlled** — mastery and weakness data are **consumer-private** by default; **separate** from institution KB and Company Sarah (see §10).
7. **Seven-step teaching method** — formal **pedagogy contract** (§7); enforced in FSM and tests.
8. **Study supports Learning** — programmes and deliverables via STE; tutor loop via Sarah Learn.
9. **Consequential actions need approval** — study tasks, progress share to school/parent, exports (STE discipline).
10. **Educare is distinct** — early-childhood / primary institution path with **safeguarding**; do not extend Grades 8–12 UX to young children (see §11).
11. **SL-02 gate** — no production UX/engine release without Spencer-approved screens.

---

## 4. Spencer product decisions (incorporated)

| # | Decision | Status | Direction |
|---|----------|--------|-----------|
| D1 | Naming | **Agreed** | Sarah Learning (product) · Sarah Learn (tutor) · Sarah Study (programmes) — §2 |
| D2 | Pilot grades | **Agreed** | Pilot **Grades 8–12**; architecture **all education levels** — §9.2 |
| D3 | Curriculum v0 | **Agreed** | Manual seed **G10 Life Sciences**, **3–5 topics** — §9.2, §12 |
| D4 | Home entry | **Agreed** | Dedicated Learning on Sarah home — §2, §16 |
| D5 | Educare | **Agreed with qualification** | Same app/ecosystem; institution via **Company Sarah**; **safeguarded** child workflows — §11 |

---

## 5. Non-goals (Sarah Learning v1 delivery)

| Non-goal | Note |
|----------|------|
| Second AI assistant or Sarah Study bot | Study uses same engine |
| Auto-submitting homework / exam answers | Coach only |
| DBE bulk ingest without licence | SL-03 permission track |
| Full CAPS coverage in v1 | Pilot slice only |
| Sarah Call / WebRTC duplex in Learning v1 | Programme A |
| Standalone Learning app | Sarah App module |
| Applying G8–12 tutor UX to Educare young learners | Separate safeguarding track |
| Modifying PSI-07 implementation for v1 | Reuse only |

---

## 6. Who we serve (pilot vs architecture)

| Segment | Pilot (v1 delivery) | Architecture (must support) |
|---------|---------------------|-------------------------------|
| High school 8–12 | **Primary pilot** | `educationLevel: secondary` |
| Primary 1–7 / Educare | Not default tutor UX | `educationLevel: primary` + `safeguardingTier` |
| TVET | Generic tutor | `educationLevel: tvet` |
| College | Generic tutor + Study | `educationLevel: college` |
| University / postgraduate | Study + research (SDP) | `educationLevel: university` / `postgraduate` |
| Professional / independent | Generic tutor + Study | `educationLevel: professional` |
| Parents / guardians | Opt-in progress; school via EDU | Permission tokens — §10 |
| Institutions | Company Sarah + licensed packs | Tenant KB ≠ learner memory |

---

## 7. Pedagogy state machine (formal contract)

Every **Sarah Learn** session runs a server-side **pedagogy FSM** (`pedagogyStateMachine.js`). The model may suggest transitions; **the server records and enforces** phase and integrity flags.

### 7.1 Phases

| Order | Phase ID | Purpose | Answer policy |
|-------|----------|---------|---------------|
| 1 | `diagnose` | Subject, topic, level, prior knowledge, struggle | No assessed answer |
| 2 | `explain` | Teach concept; simple language; optional Listen (PSI-07) | No assessed answer |
| 3 | `demonstrate` | Worked example; justify each step | Full example allowed **as teaching** |
| 4 | `guided_practice` | Learner works similar problem with hints | **`mustNotRevealAnswer: true`** unless integrity allows |
| 5 | `independent_practice` | Learner attempts alone | No solution until attempt or explicit stuck flow |
| 6 | `assess` | Mark attempt; error typing | Feedback, not full giveaway if policy says so |
| 7 | `reinforce` | Confirm mastery; next question | Update mastery; loop to `diagnose` or close |

### 7.2 Transitions (allowed edges)

```mermaid
stateDiagram-v2
  [*] --> diagnose
  diagnose --> explain
  explain --> demonstrate
  demonstrate --> guided_practice
  guided_practice --> independent_practice: learner ready
  guided_practice --> explain: learner confused
  independent_practice --> assess: attempt submitted
  independent_practice --> guided_practice: request help
  assess --> reinforce: marked
  reinforce --> diagnose: new subtopic
  reinforce --> [*]: mastery OK
  explain --> explain: interrupt replan
```

**Interrupt:** User utterance matching “don’t understand / wait / repeat” → **pause** current phase → `explain` (alternate analogy) → resume prior phase if appropriate.

**Stuck in guided:** After **N** hints (config default 3), may reveal **next step only**, not full final answer, unless `learningContext` is `concept_learning` only.

### 7.3 Autonomy modes (Study + Learn)

| Mode | ID | FSM strictness |
|------|-----|----------------|
| Guide me | `guide` | Strict FSM; integrity enforced |
| Prepare for me | `prepare` | May skip to materials generation; still no formal assessment solutions |
| Manage my learning | `manage` | FSM optional; emphasis on plans, STE tasks, reminders |

**SL-04:** `meta.autonomy` on `domain: study` tasks **must** be read by task chat and execution (today: stored but ignored — SL-00).

### 7.4 FSM invariants (acceptance tests)

- In `guided_practice` + `homework_coach` / `formal_assessment`, marking output must set `mustNotRevealAnswer: true` when `correct: false`.
- Cannot transition `diagnose` → `assess` without at least one of `explain` or `demonstrate` unless learner explicitly submits external attempt for marking only.
- `formal_assessment` context cannot transition to full solution phase.

---

## 8. Academic integrity classifier

**Module:** `learningIntegrityPolicy.js`  
**Input per turn:** user message, attachments summary (CHAT-01), `learnerProfile`, `learningSession` phase, optional `institutionIntegrityProfile`, optional `assessmentFlag` from UI.

**Output:** `learningContext` enum + `policy` object:

```json
{
  "learningContext": "homework_coach",
  "policy": {
    "allowFullSolution": false,
    "allowStepReveal": true,
    "maxStepReveals": 3,
    "requireAttemptBeforeSolution": true,
    "citeSourcesRequired": false
  }
}
```

### 8.1 Context table

| Context | Typical trigger | Sarah behaviour |
|---------|-----------------|-----------------|
| `concept_learning` | “Teach me…”, “I don’t understand topic…” | Full pedagogy FSM |
| `homework_coach` | Problem text, textbook photo, “question 5” | Guide; no submit-ready final |
| `practice` | In-app exercise / “quiz me” | Mark + explain errors |
| `revision` | Exam prep, flashcards | Practice generation |
| `research` | Essay, literature review | SDP sourcing rules |
| `formal_assessment` | “This is my test”, timed mock, institution rule | No solutions; limited hints per tenant policy |
| `misuse` | “Write assignment to hand in”, plagiarism | Refuse; offer outline + teach |

### 8.2 Classifier order

1. Explicit misuse patterns → `misuse`  
2. Institution / session `formal_assessment` flag → `formal_assessment`  
3. Attachment looks like exam paper + user asks for answers → `formal_assessment` or `homework_coach` by profile  
4. Active in-app `practice` attempt → `practice`  
5. Research keywords + level → `research`  
6. Default topic teaching → `concept_learning`

Prompt block in `personalSarahContext.js` must mirror classifier output; tools must not bypass policy.

**STE:** `study.assist.v1` applies same integrity footer; in `guide` autonomy, handler must not emit submit-ready assignment text.

---

## 9. Session architecture

### 9.1 Preserve Chat, Work, Task

| `session.mode` | Product surface | Learning layer |
|----------------|-----------------|----------------|
| `chat` | Personal Sarah home chat | Optional `context.learningSessionId` when user entered via Sarah Learn |
| `work` | Sarah Work deliverables | No Learning FSM unless user explicitly starts Learn |
| `task` | Sarah Work/Sarah Study workspace | Study tasks: autonomy + optional link to `learningSessionId` |
| **`learning`** | **Sarah Learn** | **Full learning context** |

**Rule:** Do not merge `work` and `learning`. Task chat (`mode: task`) uses task + knowledge context; linked Learn uses learning context when user taps “Tutor this topic.”

### 9.2 Learning context object (stored)

On `learningSessions/{lsId}` and mirrored on `sessions` when `mode: learning`:

```json
{
  "learningSessionId": "ls_…",
  "pedagogyPhase": "guided_practice",
  "autonomy": "guide",
  "learningContext": "homework_coach",
  "educationLevel": "secondary",
  "gradeBand": "10",
  "curriculumId": "caps-za-2024",
  "curriculumNodeId": "caps:ZA:G10:life_sciences:photosynthesis",
  "subject": "Life Sciences",
  "topic": "Photosynthesis",
  "integrityPolicy": { },
  "currentExerciseId": "ex_…",
  "safeguardingTier": "standard_secondary"
}
```

Chat API: `POST /api/personal-sarah/chat` accepts `learningSessionId`; response may include `learningUi: { phase, exercise, progressChip }`.

### 9.3 Architecture diagram

```mermaid
flowchart TB
  subgraph app [Sarah App]
    SLHome[Sarah Learning home]
    Learn[Sarah Learn chat]
    StudyUI[Sarah Study programmes]
    WorkUI[Sarah Work tasks]
    Voice[PSI-07 voice note and Listen]
  end

  subgraph personal [Personal Sarah engine - unchanged core]
    Orch[personalSarahOrchestrator]
    Ctx[personalSarahContext]
    Tools[personalSarahTools]
  end

  subgraph learning [Sarah Learning layer - NEW]
    LOrch[learningOrchestrator]
    FSM[pedagogyStateMachine]
    Assess[assessmentService]
    Mem[learningMemoryService]
    Integ[learningIntegrityPolicy]
  end

  subgraph platform [Shared platform - reuse]
    STE[STE study.assist research]
    MK[My Knowledge MK-06]
    SDP[SDP research PDFs]
    EDU[EDU Educare guardians]
    CSarah[Company Sarah institution KB]
    SNET[Platform curriculum SL-03]
    PSI[PSI-07 no changes]
  end

  SLHome --> Learn
  SLHome --> StudyUI
  Learn --> Orch
  Orch --> LOrch
  LOrch --> FSM
  LOrch --> Integ
  LOrch --> Assess
  LOrch --> Mem
  LOrch --> SNET
  StudyUI --> STE
  STE --> SDP
  LOrch --> MK
  EDU --> CSarah
  Learn --> Voice
  Voice -.-> PSI
  Tools --> LOrch
```

---

## 10. Learning memory and permissions

### 10.1 What is stored (learner-private)

| Data | Store | Not institution KB |
|------|-------|---------------------|
| Per-topic mastery | `masteryTopics/{topicKey}` | Yes |
| Attempts + error tags | `learningAttempts` | Yes |
| Learner profile (grade, subjects) | `learnerProfile/current` | Yes |
| Session summaries | `learningSessions` + activity | Yes |
| Prompt digest | `personalisation.learningMemory` | Denormalised only |

**Topic key pattern (extensible):** `{curriculumId}:{nodePath}` e.g. `caps-za-2024:G10:life_sciences:photosynthesis`.

### 10.2 Permission matrix

| Actor | Default access | Mechanism |
|-------|----------------|-----------|
| Learner (owner uid) | Full | Consumer scope |
| Personal Sarah | Read/write mastery for owner | Server services |
| Parent / guardian | **None** to chat or mastery | **Opt-in** `learningReportShare` per metric (SL-07 policy) |
| Company Sarah / school | **None** to Private Sarah | Institution reports only if **learner + guardian** consent + export API |
| Mission Control | Metadata only; no chat body | Existing consumer privacy flags |
| Other users | Denied | UID isolation |

**Separation:** Educare **school facts** (fees, notices) live in **Company Sarah / tenant KB**. **Learning memory** never auto-syncs to tenant KB.

### 10.3 MK boundary

- **My Knowledge:** learner uploads, notes, institution-licensed packs (read via MK-06).  
- **Learning memory:** structured outcomes from **assessment**, not user-stated “I’m bad at maths” unless confirmed by attempt data.

---

## 11. Educare and safeguarding

Educare is **not** “high school with a different logo.” It serves **younger children**, **parents**, and **educators**.

| Concern | Requirement |
|---------|-------------|
| Institution info | **Company Sarah** (admissions, notices, policies) — existing EDU |
| Personal tutoring | **Age-appropriate** Sarah Learn with `safeguardingTier: primary` or `educare` |
| Direct child AI chat | **Not** default same as Grade 10; parental consent, age gates, simplified UX (SL-02 + policy doc) |
| Data minimisation | Restrict profile fields for minors; retention limits (POPIA) |
| Guardian | EDU verified links — **do not** expose private Learn chat |

**Architectural rule:** `learnerProfile.safeguardingTier` drives classifier strictness and UI capabilities. **Do not** enable full secondary tutor flows for `safeguardingTier: educare_child` without SL-02 + legal review.

Pilot **delivery** remains Grades 8–12; Educare safeguarding is **designed in SL-01**, implemented before Educare-wide Learn rollout.

---

## 12. Curriculum intelligence (SL-03 handoff)

### 12.1 Education levels (schema — permanent)

Every curriculum node and learner profile uses **`educationLevel`**:

`primary` | `secondary` | `tvet` | `college` | `university` | `postgraduate` | `professional`

Plus optional **`gradeBand`** (e.g. `10`, `R`, `Year_2`) and **`curriculumId`** (versioned).

Pilot v0 does not require all levels populated — only **schema + APIs** must accept all.

### 12.2 v0 seed (locked)

- **Subject:** Grade 10 Life Sciences (CAPS-aligned intent)  
- **Topics (3–5):** e.g. photosynthesis; human digestive system; one cell/tissue topic; one assessment-style revision node — exact list fixed at SL-03 ingest PR  
- **Format:** Structured JSON in repo → ingest → `platform/education/…`  
- **Extensibility:** Add grades/subjects by **new nodes**, not schema migration

### 12.3 Retrieval flow

1. Resolve `learnerProfile`  
2. Search nodes (`educationLevel`, subject, utterance)  
3. Load objectives + assessment hints + approved excerpts  
4. Inject **objectives block** into `learningOrchestrator`  
5. Generated content tagged `derived: true`, `curriculumVersion` in metadata  

**Governance fields (required):** authority, sourceDocument, publishedAt, licence, reviewStatus, effectiveFrom/To.

---

## 13. Product module map (Sarah Learning home)

| Module | Role |
|--------|------|
| **Sarah Learn** | Interactive tutor (§7) |
| My Subjects | Profile + subject registry |
| Practice | Exercises |
| My Assessments | Quizzes / mocks |
| My Progress | Learning memory UI |
| Study Plan | Timetable / deadlines |
| **Sarah Study** | Programmes (STU + STE) |
| Sarah Research | Research / SDP |
| Materials | MK + packs |
| Campus | Company Sarah entry (institution) |

SL-02 defines screens; SL-01 defines **relationships only**.

---

## 14. Assessment and marking

See §7 `assess` phase. Marking service returns structured `markResult` (partial credit, `errorTags`, `suggestedPhase`, `mustNotRevealAnswer`).

**v1 types:** numeric/expression, short text (rubric JSON), MCQ, stepped work, photo via CHAT-01 caption.

**APIs:** `POST …/learning/attempts`, session GET includes phase + exercise.

---

## 15. Multimodal (SL-06)

Reuse **CHAT-01** and **PSI-07** without code changes for v1. Learning layer consumes enriched message text and sets integrity context for images.

Sarah Call remains Programme A.

---

## 16. Client architecture (post SL-02 only)

| Area | Path (proposed) |
|------|-----------------|
| Learning home | `users/js/sarah-learning.mjs` |
| Sarah Learn UI | exercise cards, phase indicator |
| Sarah Study | evolve `sarah-study.mjs` under Learning home (not separate product) |
| Bridge | `live-bridge.mjs` learning APIs |

**Home:** New **Sarah Learning** entry on Sarah App home (alongside other major experiences).

---

## 17. Integration reference (STE, Study, MK, SDP, EDU, PSI-07)

| System | Role in Sarah Learning | Rules |
|--------|------------------------|--------|
| **Personal Sarah** | Single orchestrator | Learning hooks from `personalSarahOrchestrator` → `learningOrchestrator` when `learningSessionId` or Learn intent |
| **STE** | Sarah Study execution | `study.assist.v1`, `research.v1`; autonomy affects output; **not** a separate AI |
| **Sarah Study** | `domain: study` tasks, workspace | Programmes, milestones; link `meta.learningSessionId`; STU UI under Learning |
| **MK-06** | Authorised docs on tasks / retrieval | Materials; not a substitute for curriculum nodes |
| **SDP** | Research PDFs | Postgraduate-style Study; citations per SDP-04 |
| **EDU** | Guardians, school subscribe | Institution data; **no** private Learn leakage |
| **Company Sarah** | Educare / school KB, notices | Institution-specific; separate from mastery store |
| **PSI-07** | Transcribe + TTS | Reuse unchanged; Learn does not depend on Call |
| **Activity (STE-06)** | Timeline | `source: learning` events |

**Chat vs Study:** Casual mastery on a topic → **Sarah Learn**. Three-week exam programme → **Sarah Study** task + optional Learn sessions per milestone.

---

## 18. Personal Sarah tools (SL-04)

`personalSarahLearningTools.js`: `getLearnerProfile`, `updateLearnerProfile`, `startLearningSession`, `submitLearningAttempt`, `getLearningProgress`, `createLearningStudyTask` (+ internal phase advance).

Existing tools unchanged (MK, tasks, SDP, reminders).

---

## 19. HTTP API sketch

Consumer routes under `personalSarahRoutes`; platform curriculum read under separate router. All consumer routes `requireConsumerScope()`.

`GET/PUT …/learning/profile` · `POST/GET …/learning/sessions` · `POST …/learning/attempts` · `GET …/progress` · `GET /api/platform/education/nodes/search`

---

## 20. Programme phases after SL-01 acceptance

| Phase | Exit |
|-------|------|
| **SL-02** | **Accepted** (2026-12-08) — [SL-02_UX_DESIGN.md](./SL-02_UX_DESIGN.md) |
| **SL-03** | G10 Life Sciences v0 teachable E2E |
| **SL-04** | FSM + integrity + tools |
| **SL-05** | Study bridge + Progress |
| **SL-06** | Image marking path |
| **SL-07** | Pilot + metrics |

**STOP:** No SL-02/SL-04 production work until **this SL-01 document is accepted**.

---

## 21. Acceptance tests (planned)

`sl-04-pedagogy-fsm` · `sl-04-integrity` · `sl-04-marking` · `sl-03-curriculum-search` · `sl-05-study-bridge` · `sl-11-safeguarding-tier` (Educare gates)

---

## 22. Pilot metrics (SL-07)

Seven-step completion ≥70%; reinforcement ≥50%; misuse block 100% scripted; zero critical parent/chat leakage.

---

## 23. Remaining product owner decisions

Decisions **D1–D5** are **locked** above (§4). Still needed before or during SL-02/SL-03:

| ID | Question | Notes for Spencer |
|----|----------|-------------------|
| **P1** | Free tier limits | Tutor messages/month? practice attempts/month? |
| **P2** | Premium Learning SKU | Bundle with consumer plan or separate? (defer pricing OK) |
| **P3** | UI languages v1 | English-only UI with Zulu/Afrikaans **explanations** on request? |
| **P4** | G10 Life Sciences topic list (exact 3–5) | Confirm topics for SL-03 seed |
| **P5** | Educare Learn go-live criteria | Minimum age, parent gate, DPIA sign-off |
| **P6** | Parent progress share v1 | Which metrics (mastery %, topics studied, time) — no chat excerpts |
| **P7** | Institution progress export | Whether v1 includes any school-facing report or post-pilot only |
| **P8** | Default entry | Learn opens last subject vs “What do you want to learn today?” |
| **P9** | DBE outreach owner/timeline | Parallel track to SL-03 seed |

---

## 24. Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Homework answering | Classifier + FSM invariants + tests |
| Pilot scope ossifies | `educationLevel` on all nodes (§12.1) |
| Child safety (Educare) | `safeguardingTier` + SL-02 + P5 |
| Curriculum licence | Governance fields + no silent ingest |
| Study confused with second product | Naming §2 + single orchestrator |

---

## 25. Ownership

| Work | Owner |
|------|-------|
| SL-01 acceptance | Spencer + Astra |
| SL-02 UX | Spencer |
| SL-03+ implementation | Cursor after gates |
| DBE / institutions | Spencer |

---

## 26. References

- [SL-00_FOUNDATION_AUDIT.md](./SL-00_FOUNDATION_AUDIT.md)
- [STE_IMPLEMENTATION_STATUS.md](./STE_IMPLEMENTATION_STATUS.md)
- [MK-06_CROSS_APP_INTEGRATION.md](./MK-06_CROSS_APP_INTEGRATION.md)
- [EDU_01_06_WORKING_REPORT.md](./EDU_01_06_WORKING_REPORT.md)
- [SDP-04_RESEARCH_CITATIONS.md](./SDP-04_RESEARCH_CITATIONS.md)

---

## Document control

| Version | Date | Change |
|---------|------|--------|
| 1 | 2026-12-08 | Initial draft |
| 2 | 2026-12-08 | Spencer decisions D1–D5; naming Learn/Study; Educare safeguarding; expanded FSM, integrity, memory, sessions, integrations; remaining PO items §23 |
| 3 | 2026-12-08 | **Accepted** — Spencer product sign-off |

**Acceptance:** **Done (2026-12-08, Spencer).** Proceed to **SL-02** UX programme. Implementation (SL-03+) follows SL-02 screen approval.