# SL-00 — Sarah Learning foundation audit

**Date:** 2026-12-08  
**Author:** Cursor (implementation)  
**Input:** Astra product vision — Sarah Learning as personal AI tutor (not assignment machine)  
**Branch audited:** `recovery/sarah-tasks-integration` (incl. local checkpoint `68ef2da` SDP work, not required for Learning)

---

## Executive summary

Sarah Learning **does not exist yet as a named product layer**. What exists today is a **Sarah Study** workspace (STU-01–03 in code comments) that treats learning mainly as **assigned work** on the same **Personal Sarah Tasks + STE execution** stack as life/admin tasks. That is a solid **substrate** for “Manage my learning” and research deliverables, but it **does not implement** the seven-step tutor loop, curriculum-aligned teaching, interactive practice/marking, or a durable **learning profile / learning memory**.

**Recommendation:** Proceed to **SL-01** as a product + architecture spec that **elevates chat-first tutoring** (Personal Sarah + new learning orchestration) and **repositions Study** as support UX—not the primary “Sarah Learning” home. Reuse STE, MK-06, SDP research, PSI-07 voice, CHAT-01 attachments, and EDU institution plumbing; build new **curriculum graph**, **session pedagogy state machine**, and **assessment/mastery** stores.

**Do not block on Sarah Call** — PSI-07 (voice note + Listen) is enough for early SL-06; Realtime/WebRTC remains Programme A.

---

## 1. Vision ↔ repo mapping

| Vision pillar | Today | Gap |
|---------------|-------|-----|
| AI tutor (teach, don’t answer assignments) | Generic Personal Sarah chat + integrity footer on `study.assist.v1` | No pedagogy policy, no “refuse to hand in answers” beyond prompt/footer |
| 7-step teaching method | Not modelled | No session phase (`diagnose → explain → demo → guided → independent → mark → reinforce`) |
| Voice-first tutoring | PSI-07 transcribe + TTS “Listen”; no duplex | Sarah Call paused; acceptable for SL v1 |
| Textbook photo / multimodal | CHAT-01 `enrichMessageWithAttachments` on personal chat | Not wired to marking workflow or structured exercises |
| Curriculum (CAPS, levels, objectives) | Institution KB (Educare packs); no national CAPS graph | **SL-03** greenfield |
| Learning Memory (fractions weak, etc.) | Task-type completion counts (`personalSarahTaskPersonalisation.js`) | No per-topic mastery / weakness model |
| Study home: Talk / Subjects / Practice / Progress | Study hub = stats + assignment list + create flows | No tutor entry, no subject registry, no progress dashboard |
| Sarah Study / Work modes (guide / prepare / manage) | UI radios persist `meta.autonomy` | **Not read** by task execution or chat orchestration |
| Research module | `research.v1` + SDP PDF (`gatherTaskResearchDraft`) | Aligned to vision’s Sarah Research for **tasks**, not chat-first |
| Campus / institution | EDU-01–06 Educare, Company Sarah, guardian verification | No student “Campus” product surface in Sarah App |
| Parent progress | Guardian links + school comms audience | No learner Private Sarah → parent learning summary (by design: privacy) |
| Academic integrity module | STE capability `integrityPolicy: support_learning` + markdown footer | No contextual rules (exam vs homework vs revision) |
| Commercial tiers | Consumer billing preview in app | Learning SKUs not defined |

---

## 2. Existing programmes (what to reuse)

### 2.1 Sarah Study (STU — client)

| Item | Location | Notes |
|------|----------|--------|
| Study hub & flows | `users/js/sarah-study.mjs` (mirrored `prototype/sarah-app-ux/`) | Categories: learning, coursework, research, exam, courses; autonomy UI |
| Entry UX | `users/index.html` — Tasks picker → **Sarah Study** vs Work | Study is sibling to Work, not primary app home |
| Task binding | `domain: 'study'`, `meta.sarahStudy: true`, `meta.studyWorkType`, `meta.autonomy` | Server persists domain on create (`personalSarahTaskStore.js`) |
| Workspace | Shared `sarah-task-workspace.mjs` | Task-scoped chat, MK block, execution, artifacts |
| Proto fallback | `localStorage` `sarah.st.tasks.proto.v1` when unsigned / API fail | Must not be relied on for Learning pilot |

**STU-04–11:** No dedicated docs in `docs/`; comments reference **STU-01–03** only. Treat higher STU IDs as **planned**, not implemented.

### 2.2 Sarah Tasks Execution (STE — server)

| Item | Location | Notes |
|------|----------|--------|
| Capability registry | `services/sarah/ste/capabilityRegistry.js` | `study.assist.v1` auto-prioritised when `domain === 'study'` |
| Study handler | `capabilityHandlers.js` | Emits **markdown study plan** + integrity footer — not interactive tutoring |
| Research | `research.v1`, `document.research.pdf.v1` | SDP-aligned research PDFs |
| Execution engine | `taskExecutionEngine.js`, permissions | Approval gates for consequential actions |
| Chat tools | `personalSarahSteTools.js` | `listPersonalTasks`, `createPersonalTask`, `listExecutionCapabilities` |
| Activity | `personalSarahActivityService.js` | Audit trail for tasks |

See `docs/architecture/STE_IMPLEMENTATION_STATUS.md`.

### 2.3 Personal Sarah intelligence

| Item | Location | Notes |
|------|----------|--------|
| Chat orchestrator | `personalSarahOrchestrator.js` | Modes: default chat vs `work` session |
| System rules | `personalSarahContext.js` | Tasks/SDP/network; **no learning-specific tutor rules** |
| Task chat | `personalSarahTaskOrchestrator.js` | Separate from main chat; MK injection |
| Work runner | `personalSarahWorkRunner.js` | Work-session deliverables |
| Voice | `personalSarahVoiceService.js` | Whisper + TTS; `streamingDuplex: false` |
| Sessions | `personalSarahSessionStore.js` | UID-scoped; attachments on messages |

### 2.4 My Knowledge (MK)

| Item | Notes |
|------|--------|
| MK-06 | Tasks/Study share `sourceDocIds`, workspace **My Knowledge** panel, retrieval in task chat |
| Documents | PSP-02 Phase B upload + search tools in chat |

**Use for:** learner-uploaded notes, institution-provided packs (where licensed), not CAPS until SL-03 ingests curriculum.

### 2.5 Sarah Document Studio (SDP)

Research PDFs and in-chat Writing cards — **adjacent** to postgraduate research, not school tutoring.

### 2.6 Education / institutions (EDU)

| Item | Notes |
|------|--------|
| Working report | `docs/architecture/EDU_01_06_WORKING_REPORT.md` |
| Guardian / learner | `schoolGuardianService.js`, portal **Parents & guardians** |
| Educare KB | `educareKnowledgePacksV*`, reception chat | School **info & admissions**, not national curriculum |
| Sarah App | School subscribe / guardian application (EDU-04) |

**Use for:** Company Sarah + verified guardian gates; **separate** from Personal Sarah tutor privacy.

### 2.7 Sarah Network

Discover, org Sarah, subscriptions — foundation for **institution-specific** learning packs (commercial vision §6–7). No **Education Knowledge Network** schema yet.

### 2.8 Sarah Call (Programme A)

Paused in app (`SARAH_CALL_HOME_UI_ENABLED = false`). SC-03 Realtime path documented; **not required** for SL-00 conclusion.

---

## 3. Data model today

| Store | Path / key | Learning relevance |
|-------|------------|-------------------|
| Tasks | `personalSarah/{uid}/tasks/{taskId}` | Study assignments; `domain`, `meta.sarahStudy`, `meta.autonomy` (unused in execution) |
| Sessions | `personalSarah/{uid}/sessions/{sessionId}` | Chat + work; no `learningSession` type |
| Deliverables | `personalSarah/{uid}/deliverables` | SDP PDFs / research — not quiz attempts |
| Activity | `personalSarah/{uid}/activityEvents` | Task events |
| Personalisation | `personalSarah/{uid}/personalisation` (task templates + **type counts**) | Not topic-level memory |
| My Knowledge | `personalKnowledge/...` | User docs + sections |
| EDU tenant | `schoolLearners`, `guardianLinks`, … | Institution only |

**Missing for Sarah Learning (SL-01 candidates):**

- `learnerProfile` (grade, curriculumId, subjects, institution link)
- `learningSessions` or session `pedagogyState`
- `masteryRecords` / `topicAttempts` / `assessmentResults`
- `curriculumNodes` (network-wide, versioned)
- `integrityContext` (assessment vs practice)

---

## 4. UX gate status

Per team rule: **no full Learning UI build without SL-02 approval**.

Current Study screens are **functional engineering UI** (hero, tabs, forms)—not the approved “Sarah Learning” home (Talk to Sarah, My Subjects, Practice, Progress). SL-02 should produce **Spencer-approved** mocks before replacing `sarah-study.mjs` hub structure.

---

## 5. Multimodal & voice (SL-06 readiness)

| Capability | Status |
|------------|--------|
| Voice note → text | CHAT-01 + personal chat route |
| Listen on replies | Client + `synthesizePersonalSarahSpeech` |
| Image → description in message | CHAT-01 vision caption injected into user turn |
| Structured “submit answer for marking” | **Missing** |
| Interactive quiz UI | **Missing** |

---

## 6. Academic integrity (current vs required)

| Situation | Today | Target (vision §11) |
|-----------|--------|---------------------|
| “Explain photosynthesis” | General chat | Tutor mode + curriculum level |
| Homework help | Study task → markdown plan | Guided steps, no final submission text |
| Formal assessment | Not detected | Institution rules + refuse direct answers |
| Research | SDP citations rules | Already strong for reports |

**Action for SL-04:** `learningIntegrityPolicy.js` (or STE extension) with **context classification** + orchestrator prompts—not only a static footer.

---

## 7. Permissions & privacy (must design in SL-01)

- **Parent ≠ Private Sarah:** EDU guardian verification does not grant chat transcript access (align with Educare KB privacy rules).
- **Minor learners:** age band, parental consent, data minimisation for learning profile.
- **Institution curriculum uploads:** licence, version, approval status (vision §4–5).

---

## 8. Test & verification inventory

| Test | Covers |
|------|--------|
| `test/mk-06-cross-app-tasks.test.mjs` | `domain: 'study'` on tasks |
| `test/ste-08-acceptance.test.mjs` | STE capabilities including study assist |
| `npm run verify:edu-06` | Educare guardian/comms |
| Personal Sarah / consumer suites | Chat, tasks—not pedagogy |

**SL-07** will need new acceptance tests for tutor loop and marking.

---

## 9. Recommended reuse matrix (SL-01 input)

| Build new | Extend existing |
|-----------|-----------------|
| Curriculum knowledge graph + ingestion (SL-03) | MK document pipeline for licensed sources |
| Pedagogy orchestrator / learning session FSM (SL-04) | `personalSarahOrchestrator.js` hooks |
| Mastery + learning memory store | Personalisation doc → `learningMemory` section |
| Practice/quiz/assessment APIs + UI (SL-04–06) | Task workspace for long “Study programmes” |
| Sarah Learning home UX (SL-02) | `mountSarahStudyHub` navigation shell |
| Integrity classifier | `study.assist.v1` + `personalSarahContext` |
| Institution learning packs on Network | EDU tenant + Company Sarah KB |
| Parent **authorised** progress summaries | Guardian service + explicit learner opt-in |

**Deprecate / avoid**

- Relying on `localStorage` proto tasks for pilots.
- Treating markdown study plans as “tutoring completed”.
- Merging assignment-completion shortcuts into chat without integrity gates.

---

## 10. Proposed programme alignment

| Astra step | Repo status | Suggested next owner |
|------------|-------------|----------------------|
| **SL-00** (this audit) | **Done** | Astra review |
| **SL-01** Product + architecture spec | **Accepted** (2026-12-08) | [SL-01_PRODUCT_AND_ARCHITECTURE.md](./SL-01_PRODUCT_AND_ARCHITECTURE.md) |
| **SL-02** UX | Not started | Design + Spencer approval |
| **SL-03** Curriculum / Network | Not started | Data model + ingestion policy (DBE permission track) |
| **SL-04** Teaching engine | Not started | Server FSM + prompts + tools |
| **SL-05** Study & Research integration | **Partial** (STE/STU) | Wire autonomy; link chat tutor ↔ study tasks |
| **SL-06** Multimodal | **Partial** (CHAT-01, PSI-07) | Marking path for images |
| **SL-07** Pilot | Not started | After SL-04 + SL-02 |

**Parallel programme:** Sarah Call (A) remains independent; Educare (EDU) feeds institution channel, not personal tutor replacement.

---

## 11. Immediate technical debt (quick wins before SL-04)

These are **not** substitutes for the teaching engine but reduce confusion:

1. **Honor `meta.autonomy`** in `taskExecutionEngine` / task chat prompts (`guide` vs `prepare` vs `manage`).
2. **Personal Sarah context block** for learning integrity + “tutor not answer bot” (short, enforceable).
3. **Study hub entry** “Talk to Sarah about this subject” → open chat with `learningIntent` prefilled (UX stub until SL-02).

---

## 12. Open questions for Spencer / Astra

1. **First pilot cohort:** Grade 8–12 only vs include tertiary from day one?
2. **Curriculum v0:** Manual seed of one subject (e.g. Grade 10 Life Sciences — photosynthesis) vs wait for DBE structured feed?
3. **Product name in app:** Rebrand **Sarah Study** → **Sarah Learning** or nested branding?
4. **Free tier scope:** Chat tutoring only vs include N practice questions/month?
5. **Relation to Educare pilot:** Same app shell, separate tenant content only?

---

## Appendix A — Key file index

```
users/js/sarah-study.mjs          — Study UI (STU-01–03)
users/js/sarah-tasks.mjs          — Work tasks (excludes domain study)
users/js/sarah-task-workspace.mjs — Shared task workspace
services/sarah/ste/*              — Execution + study.assist.v1
services/sarah/personal/*         — Chat, tasks, context, voice
services/users/chatAttachmentUnderstanding.js — Multimodal chat
services/education/*              — School guardian / educare
docs/architecture/STE_*           — Execution programme
docs/architecture/MK-06_*         — Knowledge on tasks
docs/architecture/EDU_*           — Educare programme
```

---

**SL-00 sign-off:** Ready for Astra to tighten SL-01 scope and Spencer to pick pilot + UX priority.