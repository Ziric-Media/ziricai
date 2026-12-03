# PSP-01 — Personal Sarah Profile & Data Infrastructure (read-only forensic audit)

**Audit type:** Read-only — no production or code changes  
**Date:** 2026-12-03  
**Git baseline:** branch `recovery/sarah-tasks-integration`, post `fe9df12` (SN-ADS)  
**Scope:** Identity, My Knowledge, Personal Sarah chat/tools, conversations, tasks, network consent, Mission Control visibility, security isolation

**Agreed architectural principle (2026-12-03):** Every Sarah App user has a Personal Sarah Profile registered and operable from Mission Control; **MC manages platform lifecycle and metadata, not private content** unless an explicit, audited support/legal process applies.

---

## Executive summary

| Finding | Severity |
|---------|----------|
| **My Knowledge file uploads are client-only metadata** — no Cloud Storage, extraction, chunking, or vector index | Critical gap vs product vision |
| **Personal Sarah has no `searchMyKnowledge` / `listKnowledgeSections` tools** — only a **static digest** in the system prompt | Explains “I can’t access your knowledge” UX |
| **Structured My Knowledge categories can sync to Firestore** when signed in and forms call `syncMkCategoryToServer` | Partial |
| **Personal Sarah already has a multi-domain tool layer** (news, open web, network/Discover, recommendations, reminders) | Partial PSIIL |
| **Tasks / Study / Notifications are not exposed as Personal Sarah chat tools** | Major gap for “app-connected assistant” |
| **MC consumer directory is metadata + safety; `personalKnowledgeVisible: false`** | Aligns with privacy principle |
| **Schema stubs exist** (`personalSarah`, `personalKnowledge`, `userProfiles`) but not a unified “Profile document” product model | Partial |

**PSP-02 (PSIIL)** should build on this audit: unified capability registry, knowledge retrieval pipeline, and read/create/update gates — **without** raw DB access for the model.

---

## 1. Identity & Personal Sarah Profile

| Component | Location | Status |
|-----------|----------|--------|
| Firebase Auth → API | `requireConsumerScope()` in `services/auth/consumerAuth.js` | **Implemented** — UID-scoped consumer APIs |
| Consumer profile doc | `userProfiles/{uid}` — `services/users/consumerProfileService.js` | **Implemented** — registration fields, activity, safety flags |
| Personal Sarah data root | `personalSarah/{uid}/…` — `services/database/schema.js` `PERSONAL_SARAH_COLLECTIONS` | **Implemented** — sessions, tasks, memories (collection name), usage |
| Unified “Personal Sarah Profile” aggregate | — | **Missing** — data split across `userProfiles`, `personalKnowledge`, `personalSarah`, local app state |
| MC profile admin | `consumerDirectoryService.js`, platform governance routes | **Partial** — directory, safety, subscription metadata; **no** knowledge content |

**Verdict:** Identity and ownership boundaries exist; **profile-as-product** (single manifest + lifecycle) still needs PSP-01 deliverable #1.

---

## 2. My Knowledge — storage & retrieval

### 2.1 Structured sections (forms / categories)

| Item | Detail |
|------|--------|
| Firestore path | `personalKnowledge/{uid}/sections/{sectionKey}` |
| Service | `services/users/personalKnowledgeService.js` |
| API | `GET/PUT /api/personal-knowledge/sections` — `services/api/personalKnowledgeRoutes.js` |
| App sync | `syncMkCategoryToServer`, `syncPersonalProfileKnowledge` in `prototype/sarah-app-ux/js/app.js` (on form save) |
| Permission flag | `sarahMayUse` per section — defaults vary (e.g. `documents` default **false**) |
| Sarah consumption | `buildPersonalKnowledgeDigest(uid)` → injected into Personal Sarah **system prompt** only (`personalSarahContext.js`) |

**Limits today**

- Digest cap ~4000 chars; each section body capped ~1200 chars in prompt — **not full-document RAG**.
- No re-fetch on every turn except rebuilding context at chat start (digest built once per request in `buildPersonalSarahContext`).
- **No tools** for Sarah to list sections, search, or read a document on demand.

### 2.2 File uploads (UI “Upload to My Knowledge”)

| Item | Detail |
|------|--------|
| Implementation | `loadMkUploadedFiles` / `saveMkUploadedFiles` — **browser local storage** |
| On upload | Toast: **“metadata only”** — filename, size, category link; **file bytes not sent** |
| Cloud Storage | **Not found** for consumer My Knowledge in `services/users` |
| Text extraction / chunks / vector index | **Not implemented** |
| Indexing status (ready / processing / failed) | **Not implemented** |

**Verdict:** **Partial** for structured JSON/text sections in Firestore; **not implemented** for document repository vision (CV, certificates, PDFs).

### 2.3 Why users see “Sarah can’t access My Knowledge” (e.g. WhatsApp screenshot)

Plausible combined causes (code-backed):

1. User added **uploaded files** or expects **live section listing** — backend/Sarah have **no access** to upload queue.
2. `buildPersonalKnowledgeDigest` returns `null` → system prompt says *“My Knowledge: user has not shared any sections with you yet, or sections are empty.”* — model often generalises to “I can’t access updates.”
3. Sections saved with `sarahMayUse: false` (or never synced if offline / mock / bootstrap failure).
4. Model has **no tool** to verify knowledge; denial is easier than citing digest.
5. If API runs **without OpenAI** (`OPENAI_API_KEY`), **demo mode** (`personalSarahOrchestrator.js`) — limited replies, no knowledge introspection.

---

## 3. Personal Sarah intelligence & tools (proto-PSIIL)

Orchestrator: `services/sarah/personal/personalSarahOrchestrator.js`  
Tool registry: `services/sarah/personal/personalSarahTools.js` (+ split modules)

### 3.1 Registered Personal Sarah tools (today)

| Domain | Tool names (representative) | Status |
|--------|----------------------------|--------|
| Core | `createPersonalReminder`, `summarizeCompanyConversation` | **Implemented** |
| News | `fetchSarahNewsHeadlines`, `followSarahNewsTopic`, `unfollowSarahNewsTopic` | **Implemented** |
| Open web | `searchOpenWeb`, `readOpenWebPage` | **Implemented** (env-dependent) |
| World intel | `recallWorldContext` (module) | **Implemented** (feature flags) |
| Network / Discover | `listSarahNetworkOrganisations`, `askCompanySarahOnNetwork` | **Implemented** |
| Recommendations | `querySarahRecommendations`, `recordSponsoredRecommendationPresented` | **Partial** (server flag) |
| **My Knowledge** | *(none)* | **Missing** |
| **Tasks / Work** | *(no chat tools; separate REST under `/api/personal-sarah/tasks`)* | **Missing in chat** |
| **Study** | *(no server module in personal tools)* | **Missing** |
| **Notifications** | *(inbox APIs exist; no chat tool)* | **Missing in chat** |
| **Settings / profile** | Digest only; no `getPersonalProfile` tool | **Partial** |

Task matching uses Discover search in **`personalSarahTaskNetworkMatch.js`** for assignment flows — **not** wired to casual chat.

**Verdict:** PSIIL is **partially realised** as scattered tool modules + prompt injection; **not** a unified capability registry with permissions (read/search/create/update/execute/share).

---

## 4. Conversations & sessions

| Item | Path / service | Status |
|------|----------------|--------|
| Session store | `personalSarah/{uid}/sessions/{sessionId}` — `personalSarahSessionStore.js` | **Implemented** |
| Message history | In-session turns; used for multi-turn chat | **Implemented** |
| Ownership | `userId` on session; APIs use `requireConsumerScope()` | **Implemented** |
| Cross-user isolation | UID-scoped paths; no shared collection reads in personal routes | **Implemented** (subject to security test suite) |

---

## 5. Sarah Tasks & Study

| Area | Backend | Personal Sarah chat |
|------|---------|---------------------|
| Tasks store | `personalSarah/{uid}/tasks` — `personalSarahTaskStore.js` | REST on `personalSarahRoutes.js` — **Implemented** |
| Task orchestration / ST programme | `personalSarahTaskOrchestrator.js`, etc. | **Not exposed as tools** |
| Study module | App: `sarah-study.mjs`, local/study UX | **No durable server study store found** in audit scope |
| Work workspace | `personalSarahWorkRunner.js`, work sessions | Chat mode `work` — **parallel** to Tasks UI |

**Verdict:** Tasks **persist server-side**; **Study is primarily app-local/prototype**; neither is queryable from My Sarah chat via PSIIL.

---

## 6. News, Discover, Chats, Notifications

| Module | App + API | Personal Sarah access |
|--------|-----------|------------------------|
| News | Editions API, News UI, ads (`fe9df12`) | Tool: `fetchSarahNewsHeadlines` + prefetch in orchestrator |
| Discover | `GET /api/discover/companies` | Tools: `listSarahNetworkOrganisations`, recommendations; task matcher uses `searchDiscoverCompanies` |
| Chats (company) | User conversation store | Tool: `summarizeCompanyConversation` (existing thread only) |
| Sarah Network messaging | Network routes | `askCompanySarahOnNetwork` |
| Notifications | `notificationService.js`, consumer prefs | **No** `getNotifications` tool; reminders via `createPersonalReminder` |

---

## 7. Sarah Network — consent & sharing

| Item | Status |
|------|--------|
| Connections / follow / subscribe | Network services + app live-bridge | **Implemented** (programme SNET) |
| Sharing user CV / docs to Company Sarah | Prompt says explicit user approval (“Sarah Trust”) | **Policy in prompt**; **automated share gateway not audited in depth here** |
| MC view of private content | `privacy.personalKnowledgeVisible: false` in consumer detail | **Implemented** |

**PSP-01 #7 (sharing gateway)** — treat as **partial / spec-aligned**, needs dedicated audit before production share flows.

---

## 8. Mission Control

| Capability | Status |
|------------|--------|
| Consumer directory (search, tier, safety) | **Implemented** — `consumerDirectoryService.js` |
| Personal knowledge content | **Not exposed** (`personalKnowledgeVisible: false`) |
| Personal Sarah Management (storage, indexing, profile lifecycle UI) | **Not found** — recommended PSP-01 #8 |
| Platform governance (safety, comms, SN-ADS) | **Growing** (e.g. Sarah News ads) |

---

## 9. Memory

| Item | Status |
|------|--------|
| `personalSarah/{uid}/memories` | Used for **task personalisation** doc (`personalSarahTaskPersonalisation.js`), not general long-term user memory |
| World intelligence memory | Platform-scoped, tools — **not** user private KB |
| “Sarah remembers facts from chat” (MK learn from chat) | UI flags in prototype; **no durable pipeline verified** |

---

## 10. Security & isolation (spot check)

| Control | Evidence |
|---------|----------|
| Consumer API auth | `requireConsumerScope()` on personal-knowledge, personal-sarah routes |
| Knowledge API | UID from token only — no `:uid` override in route |
| MC privacy flags | No knowledge body in consumer directory detail |
| Acceptance tests | Programme references `test/consumer-*`, `personal-sarah-*` — **re-run required** for PSP-01 sign-off |

---

## 11. PSP-01 deliverables — status matrix

| # | Deliverable | Status |
|---|-------------|--------|
| 1 | Personal Sarah Profile data model | **Partial** — split across stores |
| 2 | Firebase identity ↔ profile linkage | **Implemented** |
| 3 | Private document storage architecture | **Missing** (uploads local-only) |
| 4 | My Knowledge upload + retrieval infrastructure | **Partial** (sections only) |
| 5 | Persistent Personal Sarah memory | **Partial** (task prefs + prompt digest) |
| 6 | Conversation & task ownership | **Implemented** |
| 7 | Sarah Network consent / sharing gateway | **Partial** |
| 8 | Mission Control profile administration | **Partial** (directory, no PSP admin panel) |
| 9 | Export / retention / deletion | **Not audited** — locate existing consumer deletion hooks in follow-up |
| 10 | Security & isolation acceptance tests | **Exists in repo** — needs PSP-01 test plan |

---

## 12. PSP-02 (PSIIL) — recommended build order

**Phase A (implemented 2026-12-03):** Personal Sarah tools `listKnowledgeSections`, `readKnowledgeSection`, `searchMyKnowledge` — `personalSarahKnowledgeTools.js` + prompt rules in `personalSarahContext.js`. Test: `test/psp-02-phase-a-knowledge-tools.test.mjs`.

**Phase B (implemented 2026-12-03):** Document upload API (`POST/PUT /api/personal-knowledge/documents/uploads`), Firestore metadata + Firebase Storage bytes, text extraction (txt/pdf/docx), tools `listKnowledgeDocuments` / `readKnowledgeDocument`, search includes documents, app upload sync when signed in. Test: `test/psp-02-phase-b-knowledge-documents.test.mjs`.

**Phase B follow-ups:** vector chunks, PATCH sarahMayUse on documents, MC storage admin.

1. **My Knowledge (remaining)** — document storage, extraction, chunking, vector index; `readKnowledgeDocument` tool.
2. **Personal profile** — `getPersonalProfile` / `getPreferences` tools; align with `userProfiles` + `personal_profile` section.
3. **Tasks** — `listActiveTasks`, `getTaskProgress`, `createSarahTask` (with confirm gates).
4. **Study** — server-backed study entities **or** bridge to existing task types; then tools.
5. News, Discover, notifications, settings — mostly **wrap existing APIs** already used elsewhere.

**Prompt rule change:** When digest is present, forbid claiming no access; when absent, instruct Sarah to call `listKnowledgeSections` (once tools exist) or explain sync/permission steps.

---

## 13. Programme constraints (agreed)

- Preserve `recovery/sarah-tasks-integration` and Phase 1E / UAT work; PSP-01/02 docs and design **ahead of** production refactors.
- No unrestricted DB or Firestore access for the model — **tools + services only**.
- MC manages profiles; **does not** read private documents by default.

---

## 14. References (code)

| Area | Path |
|------|------|
| Knowledge service | `services/users/personalKnowledgeService.js` |
| Knowledge API | `services/api/personalKnowledgeRoutes.js` |
| Personal Sarah context | `services/sarah/personal/personalSarahContext.js` |
| Personal Sarah chat | `services/sarah/personal/personalSarahOrchestrator.js` |
| Personal Sarah tools | `services/sarah/personal/personalSarahTools.js`, `personalSarahNetworkTools.js`, … |
| MK upload (local) | `prototype/sarah-app-ux/js/app.js` (~`mkUploadInput` handler) |
| MC consumer privacy | `services/platformGovernance/consumerDirectoryService.js` |
| Schema | `services/database/schema.js` |

---

*End of PSP-01 forensic audit (read-only).*