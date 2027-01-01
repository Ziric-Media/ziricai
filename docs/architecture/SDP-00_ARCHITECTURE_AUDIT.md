# SDP-00 — Sarah Document Production architecture audit

**Status:** read-only audit (2026-12-07)  
**Programme:** **SDP** — Sarah Document Studio (Personal Sarah PDF deliverables)  
**Branch context:** `recovery/sarah-tasks-integration`  
**Scope rule:** This programme is **separate** from PSI acceptance. PSI-03 (`draftStructuredDocument`) UAT remains open per `PSI_ACCEPTANCE_STATUS.md`; SDP must not change PSI acceptance gates or scope.

**Central question:** What exists today for structured drafting, deliverables, storage, and download — and what must SDP build for **professional, owner-private PDFs** with chat delivery and optional Sarah Tasks for long research?

---

## 1. Executive summary

| Area | Today | Gap for Document Studio |
|------|--------|-------------------------|
| **Content intelligence** | PSI-03 `draftStructuredDocument`, open web tools, My Knowledge, task execution | No unified **document planner** output schema (sections, citations, fact vs recommendation) |
| **Structured draft** | Markdown in tool JSON / chat only | Not a finished deliverable; user copies text |
| **PDF production** | **None** (`pdf-parse` ingest only) | Need renderer + templates (SDP-01–02) |
| **File storage** | MK → Firebase Storage; evidence blobs (chunked Firestore); chat media **in-process memory** | Need **durable, uid-scoped** PDF blobs + metadata |
| **Deliverables** | Sarah Work + Sarah Tasks store **markdown/json bodies** on session/task | No binary download API, no cross-chat **deliverables history** |
| **Research → report** | Snippets + rules in prompt; STE `research.v1` = **template shell**, not LLM research | Citations not persisted on deliverable; no PDF |
| **Security** | Consumer routes use `requireConsumerScope()` + session/task ownership checks | Reuse pattern; add signed download + PDF magic-byte validation |

**Conclusion:** Reuse **orchestration**, **research tools**, **MK**, **STE lifecycle**, and **auth patterns**. Do **not** extend `draftStructuredDocument` alone — build a **Document Production pipeline** (planner → renderer → storage → deliverables service) that PSI tools and STE capabilities can call.

---

## 2. Target architecture (Spencer programme)

| Component | Responsibility | Audit: exists? |
|-----------|----------------|----------------|
| Personal Sarah | Understand request, coordinate, return download card in chat | **Partial** — chat + tools; no document tool |
| Research engine | Web + MK + user context | **Partial** — `searchOpenWeb`, `readOpenWebPage`, MK search/list |
| Document planner | Structure, sections, citations, assumptions vs facts | **Partial** — only inside `draftStructuredDocument` LLM call (markdown) |
| Document renderer | Markdown/HTML → PDF | **Missing** |
| File storage | Per-owner PDF bytes | **Partial** — patterns only (MK, evidence, chat media) |
| Deliverables service | Metadata, versions, list/history, download ACL | **Partial** — inline on work session / task |
| Sarah Tasks | Long-running research + PDF job | **Partial** — STE engine + deliverable contract; no PDF step |

Two modes (product):

1. **Immediate** — short doc from chat/context → PDF in one orchestration pass.  
2. **Research + task** — STE run with progress, sources, then PDF on completion.

---

## 3. PSI-03 — `draftStructuredDocument`

**Paths:** `services/sarah/personal/psi/personalSarahPsiTools.js`, wired via `personalSarahTools.js` → `executePersonalSarahPsiTool`.

| Attribute | Current behaviour |
|-----------|-------------------|
| **Input** | `docType` (proposal, email, report, bio, cover_letter, marketing, creative), `brief`, optional `title` |
| **Output** | OpenAI JSON → `{ markdown, summary }` returned in **tool result** to the model |
| **Persistence** | None |
| **Download** | None — model may paste markdown into chat |
| **Description** | Explicitly: *"Returns markdown the user can copy or attach to a Sarah Task."* |

**Reuse for SDP:**

- Keep as **fast markdown draft** or internal step; SDP should add a sibling capability e.g. `produceDocumentPdf` (name TBD) that calls shared **planner + renderer + deliverables** service.
- Planner can share the same system prompt patterns and `docType` taxonomy; extend types (policy, feasibility, company_profile, implementation_plan) in SDP-02/03.

**Not sufficient for acceptance:** No PDF, no storage, no authenticated link, no deliverables history, no source appendix contract.

---

## 4. Research and information gathering

| Source | Path | Role today |
|--------|------|------------|
| Open web search | `personalSarahOpenWebTools.js` → `openWebSearchService.js` | Snippets/URLs in tool JSON |
| Open web read | Same | Page text extraction |
| My Knowledge | `personalKnowledge*`, `personalSarahKnowledgeTools.js` | Ingest PDF/DOCX/txt; **no generation** |
| PSI research rules | `psi/specialistGuidance.js` (`PSI_RESEARCH_RULES_BLOCK`) | Prompt-only citation discipline in **chat** (polish may strip URLs in replies) |
| Sarah Work runner | `personalSarahWorkRunner.js` | Multi-step work assignments; markdown report on session |
| STE `research.v1` | `capabilityHandlers.js` | `buildExecutionArtifact` **template** from task meta — **not** live web research |

**Gap:** No stored **source list** on a deliverable record, no structured “sourced fact / assumption / recommendation” blocks for PDF rendering, no long-running research job that writes incremental sources (SDP-04, SDP-05).

---

## 5. Sarah Work deliverables

**Paths:** `personalSarahWorkArtifacts.js`, `buildWorkDeliverables`; API `GET /api/personal-sarah/sessions/:id/work/deliverables` and `.../:deliverableId` in `personalSarahRoutes.js` (consumer auth).

| Attribute | Current behaviour |
|-----------|-------------------|
| **Body** | Markdown (and summary fields) computed from session `workReport` / artifacts |
| **API response** | JSON with markdown text, not `application/pdf` |
| **Client** | `users/js/app.js` `downloadWorkDeliverable` → `downloadTextFile(..., 'text/markdown')` as `.md` |
| **Approval gate** | `del-primary` blocked until Level 2 approval when pending |

**Reuse:** Session ownership check pattern, deliverable index list, UI tab “Deliverables” — extend with `format: pdf`, `downloadUrl`, `mimeType`.

---

## 6. Sarah Tasks / STE deliverables

**Paths:** `services/sarah/ste/taskExecutionEngine.js`, `executionContracts.js` (`normalizeDeliverable`), `capabilityHandlers.js`, `personalSarahTaskStore.js` (`deliverables` array on task).

| Attribute | Current behaviour |
|-----------|-------------------|
| **Contract** | `format` defaults to **`markdown`**; optional `fileName` (e.g. `report.md`) |
| **`document.report.v1`** | Same as draft artifact — meta-driven markdown shell |
| **`research.v1`** | Research-mode artifact — template, not full report |
| **Persistence** | Deliverables embedded on **task document** (last ~12 merged) |
| **UI** | `users/js/sarah-task-workspace.mjs` — deliverables shown in `<pre>`; no PDF download |

**Reuse:** STE plan/run lifecycle, `normalizeDeliverable` — extend with `format: pdf`, `storageId`, `version`, `sources[]`, `contentHash`. Final capability step: `document.pdf.v1` (SDP-05).

**Note:** `personalSarahTaskExecution.js` `buildExecutionArtifact` is ST-05 v1 review gate content — valuable for **human review** copy, separate from polished PDF layout.

---

## 7. Storage and download mechanisms

### 7.1 Chat media (consumer attachments)

**Path:** `services/users/chatMediaService.js`, `chatUxRoutes.js`

- Signed token on URL; `personId` + token match for download.
- **MVP limitation:** completed chat uploads held in **in-memory `Map`** — not suitable for durable PDF deliverables on Railway restarts.
- Good pattern: HMAC token, `req.consumerAuth.uid` alignment, separate consumer vs scoped uploads.

### 7.2 My Knowledge uploads

**Path:** `personalKnowledgeDocumentService.js`, `storage/storageAdapter.js`

- Pending upload tokens, uid scoping, optional **Firebase Storage** `storagePath` when Admin credentials present.
- **Direction:** Prefer same bucket/path convention for SDP PDFs (`personalDeliverables/{uid}/...`) with Firestore metadata collection.

### 7.3 Network evidence blobs

**Path:** `network/evidenceBlobStore.js`

- Chunked durable storage, **PDF magic-byte** check (`%PDF-`), sha256 verify on read, platform-only routes.
- **Direction:** Consumer SDP store should adopt **signature validation** and checksum; different ACL (owner consumer uid, not network officer).

### 7.4 PDF libraries in repo

**`package.json`:** `pdf-parse` only (read/ingest). **No** pdfkit, puppeteer, playwright, or HTML→PDF stack.

**SDP-01 decision (out of scope for SDP-00):** Choose renderer (e.g. HTML template + headless Chromium vs PDFKit). Favour templates with headers/footers/page numbers (SDP-02).

---

## 8. Security and privacy (must-haves for SDP)

| Requirement | Current support | SDP action |
|-------------|-----------------|------------|
| Owner-only access | Work/session/task handlers compare `req.consumerAuth.uid` | Same on all deliverable routes |
| No cross-user leakage | No shared deliverable blob store yet | Namespace storage keys by `uid`; never serve without auth + id match |
| Signed or session auth download | Chat media + MK upload tokens | Short-lived signed URLs or token query param + uid check |
| Honest failures | Tool `success: false` patterns exist | Never emit download card if render/validate failed |
| File validation | Evidence store pattern | Verify `%PDF-`, size limits, optional page smoke test (SDP-07) |

---

## 9. Client UX (Sarah App)

| Surface | Today | SDP need |
|---------|-------|----------|
| Personal chat | Text replies; tool results not rendered as download cards | **Deliverable card**: title, summary, “Download PDF”, optional “Regenerate” |
| Work workspace | Markdown download | PDF + same card component |
| Task workspace | Preformatted deliverable bodies | PDF link + history list |
| Deliverables history | Per-session / per-task only | **SDP-07:** user-level or unified “My documents” feed (design in SDP-03) |

**Paths to touch (future phases):** `users/js/app.js`, `live-bridge.mjs`, mirror `prototype/sarah-app-ux/` per project convention.

---

## 10. Reuse vs build matrix

| Asset | Reuse | Extend | Replace / new |
|-------|-------|--------|----------------|
| `draftStructuredDocument` | LLM drafting step | Feed planner | Do not treat as SDP deliverable |
| `normalizeDeliverable` | Task deliverable shape | `format`, `storageId`, `sources` | — |
| `taskExecutionEngine` | Long jobs | PDF capability step | — |
| Open web + MK tools | Research phase | Citation capture | — |
| Work deliverables API | List/get pattern | Binary stream endpoint | — |
| `chatMediaService` | Token signing idea | — | Durable store (not in-memory Map) |
| `personalKnowledgeDocumentService` | Firebase storage path pattern | — | New collection for SDP metadata |
| `evidenceBlobStore` | Chunking + PDF verify | — | Owner-scoped consumer blob service |

---

## 11. Phase mapping (SDP-01 … SDP-07)

| Phase | Audit finding → work |
|-------|----------------------|
| **SDP-01** | No PDF engine; pick stack; `renderDocumentPdf(markdown|html, meta)` service |
| **SDP-02** | No professional templates; define HTML/CSS per doc family (report, proposal, policy) |
| **SDP-03** | New Personal Sarah tool + chat deliverable card + immediate path |
| **SDP-04** | Research tools lack persisted citations; planner output schema + references section |
| **SDP-05** | STE deliverables markdown-only; wire research pipeline + PDF as final step |
| **SDP-06** | MK already inputs company/profile data; inject into planner context |
| **SDP-07** | No versioning/history/validation gate; acceptance tests + regenerate + list API |

---

## 12. Acceptance criteria traceability (from programme brief)

| Criterion | SDP-00 status |
|-----------|----------------|
| PDF downloads and opens | **Not met** — no generator |
| Professional formatting | **Not met** — chat markdown only |
| Research reports with traceable sources | **Not met** — prompt/rules only |
| Facts vs assumptions vs recommendations | **Not met** — no structured schema |
| Regenerate / revise | **Not met** |
| Deliverables history | **Partial** — per work session / task arrays only |
| Private owner association | **Partial** — auth patterns exist; no SDP store |
| Failed generation reported honestly | **Partial** — tool errors exist; no render pipeline |

---

## 13. Recommended next step — SDP-01

1. **Architecture decision record** (in SDP-01 doc): PDF renderer choice, max file size, storage backend (Firebase Storage vs chunked Firestore like evidence).  
2. **Minimal vertical slice:** planner (markdown) → render → store → `GET /api/personal-sarah/deliverables/:id/content` with consumer auth.  
3. **Spike:** one template (e.g. “Research report”) with page numbers and references block.  
4. **Do not** block PSI-03 UAT; optionally note that PSI-03 remains markdown-only until SDP-03 ships.

---

## 14. Key file index

| Topic | Path |
|-------|------|
| PSI drafting | `services/sarah/personal/psi/personalSarahPsiTools.js` |
| Tool registry | `services/sarah/personal/personalSarahTools.js` |
| Work artifacts | `services/sarah/personal/personalSarahWorkArtifacts.js` |
| Work deliverables API | `services/api/personalSarahRoutes.js` |
| STE engine | `services/sarah/ste/taskExecutionEngine.js` |
| STE capabilities | `services/sarah/ste/capabilityHandlers.js` |
| Deliverable contract | `services/sarah/ste/executionContracts.js` |
| Task artifacts (templates) | `services/sarah/personal/personalSarahTaskExecution.js` |
| Chat media pattern | `services/users/chatMediaService.js` |
| MK storage | `services/users/personalKnowledgeDocumentService.js` |
| Evidence blob pattern | `services/network/evidenceBlobStore.js` |
| Client work download | `users/js/app.js` (`downloadWorkDeliverable`) |
| Task UI | `users/js/sarah-task-workspace.mjs` |
| PSI status (separate gate) | `docs/architecture/PSI_ACCEPTANCE_STATUS.md` |

---

## 15. Verification (SDP-00)

This document is **read-only**. No code changes required for SDP-00 sign-off.

**Suggested Spencer / Astra review:**

1. Confirm programme boundary (SDP vs PSI).  
2. Confirm PDF-first, DOCX/XLSX/PPTX deferred.  
3. Approve SDP-01 renderer direction (cost/latency on Railway).  
4. Prioritise immediate chat PDF vs Tasks integration order (recommend: vertical slice in chat first, then STE).