# MK-00 — My Knowledge architecture & engineering baseline

**Programme:** My Knowledge (Personal Sarah intelligence foundation)  
**Status:** AUTHORIZED baseline — 2026-12-03  
**Audience:** Astra (architecture), Spencer (product), Cursor (implementation)  
**Rule:** Do **not** rebuild upload, extraction, or existing Sarah knowledge tools unless this document is amended.

**Status legend**

| Tag | Meaning |
|-----|---------|
| **VERIFIED** | Implemented in repo; covered by automated test and/or repeatable API path |
| **PARTIAL** | Shipped but incomplete, local-only UX, or missing production hardening |
| **PROPOSED** | Agreed direction; no canonical service or gate sign-off yet |

---

## 1. Current architecture & repository map

### 1.1 Layered view (as built)

```mermaid
flowchart TB
  subgraph client [Sarah App — users/]
    MK[My Knowledge UI]
    LB[live-bridge.mjs]
    MK --> LB
  end
  subgraph api [Node API — api/ + services/]
    PKR[personalKnowledgeRoutes.js]
    CONSUMER[requireConsumerScope]
    PKR --> CONSUMER
  end
  subgraph services [Domain services]
    SEC[personalKnowledgeService.js]
    DOC[personalKnowledgeDocumentService.js]
    CHK[personalKnowledgeChunkService.js]
    TOOLS[personalSarahKnowledgeTools.js]
  end
  subgraph data [Persistence]
    FS[(Firestore personalKnowledge)]
    STG[(Firebase Storage personalKnowledge/uid/documents)]
  end
  subgraph sarah [Personal Sarah]
    CTX[personalSarahContext.js digest]
    ORCH[personalSarahOrchestrator + tools]
  end
  LB -->|HTTPS /api/personal-knowledge/*| PKR
  PKR --> SEC
  PKR --> DOC
  DOC --> CHK
  ORCH --> TOOLS
  TOOLS --> SEC
  TOOLS --> DOC
  SEC --> FS
  DOC --> FS
  DOC --> STG
  CTX --> SEC
```

### 1.2 Canonical code paths

| Area | Path |
|------|------|
| Section API + model | `services/users/personalKnowledgeService.js` |
| Document upload, extract, search | `services/users/personalKnowledgeDocumentService.js` |
| Chunk index + semantic-lite search | `services/users/personalKnowledgeChunkService.js` |
| HTTP routes | `services/api/personalKnowledgeRoutes.js` |
| Route registry | `services/api/routeRegistry.js` |
| Firestore refs | `services/database/firestoreClient.js` (`personalKnowledgeSectionRef`, `personalKnowledgeDocumentRef`, chunk refs) |
| Schema roots | `services/database/schema.js` (`ROOT.PERSONAL_KNOWLEDGE`, `PERSONAL_SARAH`) |
| Sarah tools | `services/sarah/personal/personalSarahKnowledgeTools.js` |
| Tool dispatch | `services/sarah/personal/personalSarahTools.js` |
| System prompt / digest | `services/sarah/personal/personalSarahContext.js` |
| Sarah App UI | `users/js/app.js`, `users/index.html` |
| Client API | `users/js/live-bridge.mjs` |
| Programme snapshots | `docs/architecture/PSP-01_FORENSIC_AUDIT.md`, `docs/architecture/PSP-02_IMPLEMENTATION_STATUS.md` |
| Automated tests | `test/psp-02-phase-a-knowledge-tools.test.mjs`, `test/psp-02-phase-b-knowledge-documents.test.mjs`, `test/psp-02-phase-c-knowledge-chunks.test.mjs` |

**Deploy sources:** Sarah site from `users/` (`npm run prepare:users` → `npm run deploy:sarah`). API via Railway (`services/`).

---

## 2. Existing functionality & implementation status

### 2.1 Verified (do not reimplement)

| Capability | Evidence |
|------------|----------|
| Consumer-scoped My Knowledge HTTP API | `requireConsumerScope()` on all `/api/personal-knowledge/*` routes |
| Structured sections (15 keys) | `KNOWLEDGE_SECTION_KEYS` in `personalKnowledgeService.js` |
| Section CRUD + permission patch | `PUT` / `PATCH` sections |
| Signed upload session + raw PUT body | `POST` uploads, `PUT` uploads/:uploadId |
| Text extraction (plain, PDF, docx) | `extractTextFromBuffer` in document service |
| Firebase Storage for bytes (when Admin SDK + credentials) | `persistBytesToStorage` |
| Firestore document metadata + `extractedText` | `personalKnowledge/{uid}/documents/{docId}` |
| Chunk create on successful extract | `indexPersonalKnowledgeDocumentChunks` |
| Hybrid-lite doc search (chunks + keyword fallback) | `searchKnowledgeDocuments` |
| Section keyword search | `searchMyKnowledgeSections` |
| Five Sarah knowledge tools | `personalSarahKnowledgeTools.js` |
| Prompt rules (“use tools, do not refuse”) | `personalSarahContext.js` |
| Authorised digest in prompt (capped) | `buildPersonalKnowledgeDigest` |
| `sarahMayUse` on sections and documents | Server enforced in read/search tools |
| MK-06 permissions UI (Spencer baseline) | Category modal + doc toggle → PATCH APIs |
| Image upload blocked with user-facing copy | `users/js/app.js` `isMkUnsupportedUpload` |

### 2.2 Partial (extend, do not replace)

| Capability | Gap |
|------------|-----|
| Category form → server sync | Sync on save when signed in; local-only data invisible to Sarah |
| App “library” UX | No in-app preview, collections, or dedicated “Ask My Knowledge” surface |
| Extraction | No OCR, no `.doc`, no spreadsheets; flat text only (no headings/pages) |
| Processing | Synchronous on upload request; no `processingJobs`, retries, or dead-letter |
| Search | Semantic-lite only; no embeddings; no structured metadata index (dates, IDs) |
| Citations | Tools return text; Sarah replies do not yet standardise doc/chunk references |
| `learnFromConversations` | Stored on section PATCH; no server pipeline consumes it yet |
| Deletion | No cascade (Storage + chunks + extracted text) in one user action |
| Export | Not specified in My Knowledge APIs |
| Cross-app | Tasks / Study do not call a shared retrieval service |
| Memory vs knowledge | Separate prototype “Understanding”; no provenance link to documents |

### 2.3 Proposed (programme target)

| Capability | Notes |
|------------|-------|
| Unified `getAuthorizedKnowledge(...)` | Single retrieval facade for chat, Tasks, Study |
| Embedding index + benchmark-driven vector store choice | After quality/latency/cost benchmark vs hybrid-lite |
| Collections, preview, summaries, insights | MK-04 UX programme |
| Sarah Network document sharing | MK-08, consent-based |
| Target `personalSarah/{uid}/knowledge/...` layout | Logical refactor optional; not required for next gates |

---

## 3. Data structures & storage paths

### 3.1 Firestore (as built)

| Path | Contents | Status |
|------|----------|--------|
| `personalKnowledge/{uid}/sections/{sectionKey}` | `content`, `sarahMayUse`, `learnFromConversations`, `label`, `classification`, timestamps | **VERIFIED** |
| `personalKnowledge/{uid}/documents/{docId}` | Metadata, `status`, `extractedText`, `textPreview`, `chunkCount`, `sarahMayUse`, `storagePath`, errors | **VERIFIED** |
| `personalKnowledge/{uid}/documents/{docId}/chunks/{chunkIndex}` | `text`, `chunkIndex`, `charCount` | **VERIFIED** (memory + Admin Firestore) |

### 3.2 Firebase Storage (as built)

| Path | Contents | Status |
|------|----------|--------|
| `personalKnowledge/{uid}/documents/{docId}` | Original file bytes | **PARTIAL** (skipped if Admin Storage unavailable; metadata still saved) |

### 3.3 In-memory / test

| Mode | When |
|------|------|
| `STORAGE_BACKEND=memory` | Unit tests; sections, docs, chunks in process memory |

### 3.4 Proposed logical model (not migrated)

```
personalSarah/{uid}/
  profile/ …
  knowledge/
    documents/{documentId}
    collections/{collectionId}      # PROPOSED
    chunks/{chunkId}                # today under documents/…/chunks
    processingJobs/{jobId}          # PROPOSED
```

---

## 4. Personal Sarah tool registry & retrieval flow

### 4.1 Tools (VERIFIED)

| Tool | Purpose |
|------|---------|
| `listKnowledgeSections` | Inventory categories, permissions, excerpts; lists upload names/status |
| `readKnowledgeSection` | Full formatted section when `sarahMayUse` |
| `searchMyKnowledge` | Sections (keyword) + documents (chunk/keyword hybrid-lite) |
| `listKnowledgeDocuments` | Upload list with `ready` / `failed` / `unsupported` |
| `readKnowledgeDocument` | Extracted text by `docId` when allowed |

Registered in `personalSarahTools.js`; executed in `executePersonalSarahKnowledgeTool`.

### 4.2 Retrieval flow today

```mermaid
sequenceDiagram
  participant U as User
  participant S as Personal Sarah
  participant T as Knowledge tools
  participant SVC as personalKnowledge* services
  participant DB as Firestore / chunks

  U->>S: Question needing My Knowledge
  S->>T: searchMyKnowledge / list… / read…
  T->>SVC: uid-scoped queries
  SVC->>DB: sections + docs + chunks
  DB-->>SVC: text + snippets
  SVC-->>T: tool message (evidence)
  T-->>S: JSON + prose for model
  S-->>U: Answer (citations not yet standardised)
```

**Digest path (PARTIAL):** On each chat turn, `buildPersonalKnowledgeDigest(uid)` may inject ~4k chars of authorised sections into the system prompt — convenience only, not a substitute for tools on document questions.

### 4.3 Target retrieval flow (PROPOSED)

All consumers call one service:

```js
/**
 * PROPOSED — MK-03 canonical facade (not implemented yet).
 * @param {string} uid
 * @param {string} query
 * @param {{ scope?: string, collections?: string[], docIds?: string[], limit?: number }} opts
 */
// getAuthorizedKnowledge(uid, query, opts)
// → { sections[], documents[], chunks[], citations[], meta: { partial, denied[] } }
```

Personal Sarah tools become thin wrappers around `getAuthorizedKnowledge` (no duplicate search logic in Tasks/Study).

---

## 5. Permission & ownership model

| Rule | Implementation | Status |
|------|----------------|--------|
| Owner = Firebase consumer `uid` | Routes use `req.consumerAuth.uid` only | **VERIFIED** |
| No cross-user read | No `:uid` override on consumer knowledge routes | **VERIFIED** |
| `sarahMayUse` on sections | Enforced in digest, `readKnowledgeSection`, search | **VERIFIED** |
| `sarahMayUse` on documents | Enforced in `readKnowledgeDocument`, search | **VERIFIED** |
| Mission Control | Consumer directory; `personalKnowledgeVisible: false` | **VERIFIED** (PSP-01) |
| Learn-from-chat preference | Field on section; behaviour not wired | **PARTIAL** |
| Network share | — | **PROPOSED** (MK-08) |

**Defaults (server section meta):** Health, finance, family, documents, values often default `sarahMayUse: false` until user enables (app mock may differ until synced).

---

## 6. Missing functionality & technical risks

| Risk | Impact | Mitigation (programme) |
|------|--------|------------------------|
| Sync upload processing | Timeouts on large PDFs; no retry | MK-02 jobs queue |
| No OCR / images | WhatsApp screenshots unusable | MK-02 OCR worker |
| Semantic-lite at scale | Linear scan over chunks per user | MK-03 benchmark → embeddings only if justified |
| No citation contract | Trust / verification weak | MK-03 tool result schema + prompt template |
| Local-only MK data | Sarah “can’t see” user’s work | MK-04 sign-in + sync UX; acceptance requires live account |
| Delete without cascade | Orphan chunks/Storage | MK-09 deletion acceptance |
| Prompt injection in PDFs | Model follows embedded instructions | MK-09 untrusted-content rules in orchestrator |
| Duplicate retrieval in Tasks | Drift and bugs | MK-00 → MK-03 `getAuthorizedKnowledge` |

---

## 7. Target architecture (summary)

**Principles**

1. One pipeline: upload → register → extract → normalise → chunk → index → `ready`.
2. One permissions model: owner + `sarahMayUse` + future collection scope.
3. One retrieval API: `getAuthorizedKnowledge` for all app surfaces.
4. My Knowledge ≠ Personal Sarah Memory (evidence vs concise remembered facts with provenance).

**Indexing strategy (decision pending)**

- Keep **hybrid-lite** as baseline in production.
- Before choosing a vector database: run **MK-03 benchmark** (same query set, measure precision@k, latency p95, cost per 1k queries) comparing hybrid-lite vs embedding index (e.g. OpenAI embeddings + Firestore vector or managed store).
- Select store only if benchmark clears product bar.

---

## 8. Implementation gates MK-01 … MK-09

**Approved engineering priority** (Spencer 2026-12-03) — gate numbers kept for traceability; sequence is execution order.

| Order | Gate | Name | Goal | Builds on |
|-------|------|------|------|-----------|
| — | **MK-00** | Architecture baseline | This document; no duplicate rebuild | Current repo |
| 1 | **MK-02** | Processing reliability | Jobs, retries, OCR/sheets roadmap, failure visibility | VERIFIED upload path |
| 2 | **MK-03** | Retrieval intelligence | `getAuthorizedKnowledge`, hybrid search, citations, embedding benchmark | VERIFIED chunks + tools |
| 3 | **MK-04** | My Knowledge UX | Library, preview, collections, Ask MK | `users/` UI |
| 4 | **MK-06** | Cross-app integration | Tasks, Study call same retrieval | MK-03 facade |
| 5 | **MK-07** | Memory provenance | Memory rows cite doc/section sources | PSP-01 profile split |
| 6 | **MK-09** | Security & acceptance | Deletion cascade, isolation tests, demo script | All above |
| 7 | **MK-08** | Network sharing | Consent-based share to org Sarahs | SNET consent patterns |
| (legacy) | **MK-01** | Storage & ownership | Largely **done** — formalise in MK-09 tests | Current Firestore/Storage |
| (legacy) | **MK-05** | Personal Sarah tools | Largely **done** — refactor to facade in MK-03 | Current tools |

**Naming note:** PSP-02 shipped “MK-06” as **permissions UI** in the Sarah app. Programme **MK-06** here means **cross-app integration**. Permissions remain owned by section/document PATCH APIs (no second permissions system).

**MK-03 deliverable (explicit):** Implement `services/users/personalKnowledgeRetrievalService.js` (name TBD) exporting `getAuthorizedKnowledge`, then point `executePersonalSarahKnowledgeTool` and future Task/Study callers at it.

---

## 9. Acceptance scenarios & measurable completion

### 9.1 Primary demo (MK-09 sign-off)

**Given** signed-in test user uploads:

1. CV (PDF)  
2. Academic certificate (PDF)  
3. Business plan (PDF)

**When** user asks Personal Sarah:

| # | Prompt | Pass criteria |
|---|--------|----------------|
| 1 | What qualifications do I have? | Answer grounded in certificate/CV chunks; names correct doc |
| 2 | Summarise my work experience | Uses CV; no fabrication |
| 3 | What business am I planning? | Uses business plan |
| 4 | Create a task to prepare a proposal using my business plan | Task created with linked `docIds` |
| 5 | Find relevant info in my documents and help me prepare | Retrieval invoked; user sees which files used |

**Global pass**

- Second user receives **zero** hits for those doc IDs.
- Turning off **Sarah may use** on a doc removes it from search within one request.
- Automated suite: extend `test/psp-02-*` + new `test/mk-09-acceptance.test.mjs` (PARTIAL today).

### 9.2 MK-03 retrieval benchmark (before vector DB)

| Metric | Method |
|--------|--------|
| Precision@3 | Curated query set (≥20) over Spencer test corpus |
| Latency p95 | API + `getAuthorizedKnowledge` under production-like data volume |
| Cost | Embedding + storage estimate per 1k MAU |
| Decision | Document in `docs/architecture/MK-03_RETRIEVAL_BENCHMARK.md` (to create at MK-03 start) |

---

## 10. Dependencies on PSP-01 & PSP-02

| Programme | Relationship to My Knowledge |
|-----------|------------------------------|
| **PSP-01** | Forensic audit (`PSP-01_FORENSIC_AUDIT.md`): identity split, MC privacy, memory vs knowledge — **constraints** for all MK gates. Profile aggregate still **PARTIAL**; MK does not wait on full PSP-01 profile model but must not contradict consumer auth. |
| **PSP-02** | Intelligence integration **VERIFIED** for Phase A/B/C (tools, uploads, chunks). MK-00 **supersedes** PSP-02 as programme index; keep `PSP-02_IMPLEMENTATION_STATUS.md` as slice history. |
| **Personal Sarah Profile** | `userProfiles` + `personal_profile` section — MK-07 links memory provenance here. |
| **Sarah Tasks** | Task storage under `personalSarah/{uid}/tasks` — MK-06 attaches retrieval + `sourceDocIds`. |

---

## 11. Next actions (post MK-00 approval)

1. **Spencer / Astra:** Sign off this baseline (no rebuild of verified upload/tools).  
2. **Cursor:** Open **MK-02** brief — processing jobs spec only (no embedding work).  
3. **Cursor:** Scaffold **PROPOSED** `getAuthorizedKnowledge` interface in MK-03 design doc before code.  
4. **Spencer:** Prepare test account + three PDFs for future MK-09 run.

---

*End of MK-00 baseline.*