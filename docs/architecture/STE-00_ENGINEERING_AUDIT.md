# STE-00 — Sarah Tasks Execution & Orchestration (forensic audit)

**Status:** read-only audit (2026-12-04)  
**Programme:** STE — Sarah Tasks Execution & Orchestration  
**Prerequisite:** PSP-02 My Knowledge v1 (MK-00 → MK-09) — **shipped on branch**  
**Audience:** Astra (programme), Spencer (product), Cursor (implementation)

---

## 1. Executive summary

Sarah already has a **credible Tasks v1**: Firestore-backed tasks, per-task **session** (`mode: task`), workspace UX, rule-based intelligence (ST-04), **artifact execution with approval gates** (ST-05), templates/routines (ST-06), and **My Knowledge** retrieval on tasks (MK-06).

What is **not** yet built is Astra’s **execution platform** layer:

| Layer (STE vision) | Today |
|--------------------|--------|
| Unified **capability registry** (shop, pay, docs, study, book, research) | Partial — `taskType` + `executionModeForTask` only; **no connector registry** |
| **Real** commerce / booking / bill-pay execution | **Stubbed** — markdown artifacts + “approve submit”; chat **work-link stubs** only |
| **Document production** (PPTX, DOCX, XLSX) | **Not present** — artifacts are in-task markdown bodies |
| **App-wide Activity & Context Engine** | **Not present** — ad-hoc reads (home cards, notifications); tenant **event bus** is not consumer-scoped |
| Personal Sarah **orchestrates tasks from chat** | **Weak** — tasks are REST/workspace; **no task tools** in `PERSONAL_SARAH_TOOL_DEFINITIONS` |

**Recommendation:** Proceed **STE-01** (unified execution architecture + capability IDs) in parallel with **STE-06** foundation (consumer activity event schema + ingest), because app-wide awareness is a **platform service**, not a Tasks-only feature.

---

## 2. Locked principles (from programme brief)

1. **Personal Sarah** = single conversational entry; does not embed every feature’s internals — invokes **capabilities** with permissions.
2. **Sarah Tasks** = execution engine for **persistent, multi-step, outcome-bearing** work — not every chat turn.
3. **Activity engine** = shared platform; modules **publish** structured events; Sarah **queries** summaries then **authoritative records** for detail.
4. **Financial / external actions** = explicit human approval; Sarah never auto-pays from casual mention.
5. **My Knowledge** = authorised corpus; Tasks attach `sourceDocIds` and retrieval bundles (MK-06).

---

## 3. Current implementation map

### 3.1 Data stores (consumer / `personalSarah/{uid}/…`)

| Collection / area | Service | Purpose |
|-------------------|---------|---------|
| `sessions` | `personalSarahSessionStore.js` | Chat (`mode: chat`), Work (`mode: work`), **Task** (`mode: task`, `context.taskId`) |
| `tasks` | `personalSarahTaskStore.js` | Reminders, preparation, execution metadata, checklist, timeline, artifacts |
| `tasks` personalisation doc | `personalSarahTaskPersonalisation.js` | Templates, completion learning |
| My Knowledge | `personalKnowledge*` | Sections, documents, memories, shares (MK programme) |

### 3.2 Task lifecycle (server)

| Stage | Code | Notes |
|-------|------|-------|
| Create | `POST /api/personal-sarah/tasks` | Allowance gate (`personalSarahTaskAllowance.js`) |
| Assign | `assignPersonalSarahTask` | Creates/links `mode: task` session; ack + optional plan approval |
| Chat in task | `POST …/tasks/:id/chat` | **Isolated** from Chats list (client: `thread.task`; API: `mode: task`) |
| Intelligence | `personalSarahTaskIntelligence.js` | Rule-based checklist/timeline/suggestions (no LLM in v1) |
| Execute | `personalSarahTaskExecution.js` | Builds **artifact** markdown; `awaiting_review` → `approve submit` |
| Workspace | `GET …/tasks/:id/workspace` | Task + session messages + knowledge enrichment |

**Lifecycle states** (`personalSarahTaskOrchestrator.js` — `TASK_LIFECYCLE`): acknowledging → awaiting_user / awaiting_approval → in_progress → awaiting_review → submitted_pending_external (via approve language).

### 3.3 Task taxonomy (product)

| Dimension | Values | Where |
|-----------|--------|-------|
| `taskKind` | `reminder` \| `preparation` \| `execution` | Store + UX |
| `categoryId` | six purple categories (applications, shopping, …) | `users/js/sarah-tasks.mjs` |
| `taskType` | per-form types (`government`, `compare_products`, `payment`, …) | Forms + intelligence templates |
| `executionModeForTask` | research \| draft \| booking \| payment \| application \| delegate \| assist | ST-05 |

### 3.4 Personal Sarah chat tools (today)

Defined in `personalSarahTools.js` (aggregated):

- **Core:** `createPersonalReminder` (writes task-shaped reminders — **only task-adjacent chat tool**)
- **Knowledge:** list/read/search sections & documents (PSP-02)
- **News, Network, Discover, recommendations, open web, world intel** — read/act within those domains
- **Not included:** list/create/update tasks, assign, run execution step, fetch workspace, query activity timeline

**PSP-01 verdict still accurate:** task orchestration is **not exposed as chat tools**.

### 3.5 Sarah Work (parallel track)

| Item | Location | Relation to Tasks |
|------|----------|-------------------|
| Work sessions | `mode: work`, submit/cancel/report APIs | Separate daily **work task** quota; deliverables API on session |
| Work runner | `personalSarahWorkRunner.js` | Long-running work — **not** unified with `personalSarahTaskExecution` |
| Home cards | `sarahHomeIntelligenceService.js` | Pulls sessions, reminders, news, network updates — **not** full task/event index |

**Risk for STE:** two execution metaphors (Task artifacts vs Work deliverables) unless STE-01 merges under one **execution step** model.

### 3.6 Chat ↔ commerce stubs

`chatWorkRoutes.js` — `order-link`, `payment-link`, `booking-link` create **in-memory work links** via `chatWorkLinkService.js`. No basket, Paystack charge, or order provider.

Consumer **plan** checkout: `consumerCheckoutPaymentService.js` (Paystack/Stripe) — **subscriptions only**, not user-initiated bill pay from Sarah.

### 3.7 Study

| Layer | Status |
|-------|--------|
| App UX | `domain: study`, study-oriented task forms |
| Server | Tasks can carry `meta.sarahStudy`; **no separate study gradebook API** in audit scope |
| MK-06 | Task workspace + `sourceDocIds` |

### 3.8 Notifications & partial “awareness”

| Source | Consumer sees | Sarah chat can query? |
|--------|---------------|------------------------|
| Task assign / approval | `notificationService.js`, push deep links | No tool |
| Reminders due | Polling + scheduler | Via reminders list in home context only |
| My Knowledge processing | App polls library | Tools: document list/status |
| Network subscriber updates | Home cards | No unified timeline tool |

There is **no** `personalSarah/{uid}/activity` or consumer event index matching Astra’s illustrative `eventType: task.completed` schema.

### 3.9 Platform events (tenant — not consumer PSIIL)

`services/events/eventBus.js`, `eventTypes.js` — automation, CRM, portal. **Not wired** to Personal Sarah consumer activity feed.

---

## 4. Capability gap matrix (vision vs v1)

| Capability | User story (abbrev.) | Exists today | Gap |
|------------|----------------------|--------------|-----|
| **Shopping / ordering** | Compare laptops → order | Form fields + `compare_products` artifact | No product search connector, cart, order API, tracking |
| **Payments** | Pay electricity | `payment` execution mode + artifact text | No bill retrieval, no authorised charge flow; subscription checkout only |
| **Homework / study** | Assignment help | Preparation tasks + MK retrieval | No integrity policy module; no structured “assignment” entity; artifacts are markdown |
| **Documents** | PPTX on mining sector | Draft artifacts | No file generation pipeline (PPTX/DOCX/XLSX) or Storage deliverables on task |
| **Bookings** | Hotel / reservation | `find_booking` artifact | No provider search/book API; chat booking-link stub |
| **Research** | Multi-step project | Research artifact + open web tools in **chat** | Research not a **registered task capability** with retries/state machine |
| **App operations Q&A** | “What did we do this week?” | Home cards + manual module APIs | **No Activity & Context Engine** |

---

## 5. Five-layer architecture — fit/gap

```
Personal Sarah (chat + tools)
        ↓ invoke
Task Intelligence & Orchestrator  ← personalSarahTaskOrchestrator (+ intelligence)
        ↓ steps
Execution Engine                  ← personalSarahTaskExecution (v1 artifacts only)
        ↓ gated by
Permission Engine                 ← approval phrases, work L2 approvals, consent grants (network/MK share)
        ↓ calls
Capability & Connector Registry   ← MISSING (only implicit taskType → mode)
        ↓ reads
Profile, MK, Tasks, Activity      ← MK yes; Activity MISSING
```

---

## 6. STE programme readiness

| Phase | Focus | Depends on | Audit note |
|-------|--------|------------|------------|
| **STE-00** | This audit | MK baseline | **Done** |
| **STE-01** | Unified task type, lifecycle, execution steps, deliverable model | STE-00 | Align Task vs Work deliverables |
| **STE-02** | Document production | STE-01, Storage | Greenfield |
| **STE-03** | Research + education | MK, STE-01, Study UX | Policy + connectors |
| **STE-04** | Commerce & ordering | STE-01, Discover?, external APIs | Major integrations |
| **STE-05** | Payments | STE-01, RS02/Paystack patterns | **New** consumer payment intent separate from plan SKU |
| **STE-06** | Activity & context platform | Auth, idempotent ingest | **Start early** — cross-cutting |
| **STE-07** | Sarah orchestration (capability discovery) | STE-01, STE-06, tools | Add `listTasks`, `getTask`, `createTask`, `runCapability`, `queryActivity` tools |
| **STE-08** | Security & acceptance | All | Extend MK-09 patterns |

---

## 7. Proposed STE-06 event sketch (normative for STE-01+)

Illustrative — to be ratified in STE-06 spec:

```json
{
  "eventId": "evt_uuid",
  "uid": "consumer_uid",
  "source": "sarah_tasks",
  "eventType": "task.completed",
  "entityType": "task",
  "entityId": "task_456",
  "timestamp": "ISO-8601",
  "visibility": "private",
  "summary": "Business proposal completed",
  "status": "succeeded",
  "idempotencyKey": "sarah_tasks:task_456:completed:v1"
}
```

**Publishers (initial):** `personalSarahTaskStore` (create/update/complete/cancel), `personalKnowledgeDocumentPipeline` (processing ready/failed), `personalKnowledgeShareService`, `consumerCheckoutPaymentService` (payment succeeded), `notificationService` (optional fan-in).

**Consumers:** Personal Sarah tools (`queryPersonalActivity`, `explainEntity`), home feed, future MC ops (metadata-only).

---

## 8. Suggested sequencing (engineering)

1. **STE-06 minimal** — event ingest + list API + Firestore index + publish from task create/complete/doc ready (no UI yet).
2. **STE-01** — capability registry table + execution step runner wrapping existing ST-05 artifacts as `capabilityId: "artifact.v1"`.
3. **STE-07 thin** — Personal Sarah tools: `listPersonalTasks`, `getPersonalTask`, `queryPersonalActivity` (read-only).
4. **STE-02 pilot** — one deliverable type (e.g. PDF report from template) stored on task `artifacts` + download URL.
5. **STE-04 / STE-05** — only after approval UX and metering design signed by Spencer.

---

## 9. Key file index

| Area | Path |
|------|------|
| Task store | `services/sarah/personal/personalSarahTaskStore.js` |
| Orchestrator | `services/sarah/personal/personalSarahTaskOrchestrator.js` |
| Execution | `services/sarah/personal/personalSarahTaskExecution.js` |
| Intelligence | `services/sarah/personal/personalSarahTaskIntelligence.js` |
| Task APIs | `services/api/personalSarahRoutes.js` |
| Task + MK context | `services/users/personalKnowledgeTaskContext.js` |
| Personal tools | `services/sarah/personal/personalSarahTools.js` |
| Workspace UI | `users/js/sarah-task-workspace.mjs`, `users/js/sarah-tasks.mjs` |
| Programme UX | `docs/architecture/SARAH_TASKS_ST01_PROGRAMME.md`, ST-04–ST-06 docs |
| Related audit | `docs/architecture/PSP-01_FORENSIC_AUDIT.md` §5 |

---

## 10. Tests to extend (STE-08 seeds)

| Existing | Extend for STE |
|----------|----------------|
| Task/orchestrator tests (if any) | Lifecycle + capability dispatch |
| `mk-06-cross-app-tasks` | Execution deliverable + `sourceDocIds` |
| `mk-09-acceptance` | Payment/commerce must-not-auto-execute |
| Consumer isolation suites | Activity events uid-scoped |

---

## 11. Spencer decision points (before STE-01 build)

1. **Unify Sarah Work and Sarah Tasks execution** under one deliverable model, or keep Work for “heavy” jobs and Tasks for life ops?
2. **First real connector priority:** documents (STE-02) vs commerce (STE-04) vs activity-only (STE-06)?
3. **Study / homework:** support-only positioning and UI copy (academic integrity) — product sign-off.
4. **Payment scope:** consumer bill-pay vs marketplace checkout vs subscriptions (already live).

---

**STE-00 complete.** Next engineering slice: **STE-06 schema + ingest** and **STE-01 capability registry** (unless Spencer reprioritises).