# PSP-02 — My Knowledge ↔ Personal Sarah (status)

**Updated:** 2026-12-03

## Shipped

| Slice | Deliverable |
|-------|-------------|
| Phase A | Tools: `listKnowledgeSections`, `readKnowledgeSection`, `searchMyKnowledge` + prompt rules |
| Phase B | Document upload API, storage, extraction (txt/pdf/docx), `listKnowledgeDocuments` / `readKnowledgeDocument` |
| MK-06 | Category **Permissions** modal → `PATCH /api/personal-knowledge/sections/:sectionKey` (`sarahMayUse`, `learnFromConversations`) |
| MK-06 | Upload **Sarah may use** toggle → `PATCH /api/personal-knowledge/documents/:docId` |
| Upload UX | Reject photos/screenshots with clear copy; modal explains supported types |
| Phase C | Chunk index on ingest; semantic-lite retrieval (TF cosine + bigrams) in `searchKnowledgeDocuments` / `searchMyKnowledge` |

## Tests

```bash
node test/psp-02-phase-a-knowledge-tools.test.mjs
node test/psp-02-phase-b-knowledge-documents.test.mjs
node test/psp-02-phase-c-knowledge-chunks.test.mjs
```

## MK-02 (2026-12-03)

- Processing jobs: `personalKnowledge/{uid}/processingJobs/{jobId}`
- Upload wraps extract/store/chunk via `personalKnowledgeProcessingService.js`
- `GET .../documents/:docId/processing`, `POST .../documents/:docId/retry`
- Test: `test/mk-02-processing-reliability.test.mjs`

## MK-03 v1 (2026-12-03)

- `getAuthorizedKnowledge` + citation refs (`personalKnowledgeCitations.js`)
- Tool messages include **Sources (My Knowledge)** block; prompt requires citing refs in replies
- Benchmark: `scripts/mk-03-retrieval-benchmark.mjs` (golden set Precision@3 = 100% on synthetic corpus)
- Test: `test/mk-03-retrieval-citations.test.mjs`
- Design: `docs/architecture/MK-03_RETRIEVAL_INTELLIGENCE.md`, `MK-03_RETRIEVAL_BENCHMARK.md`
- **No embedding index** until real-corpus benchmark fails 80% bar

## MK-04 v1 (2026-12-03)

- Sarah App: document library from API, status pills, processing poll, preview modal, failed retry
- **Ask My Knowledge** → `POST /api/personal-knowledge/search` (same `getAuthorizedKnowledge` as tools)
- Live bridge: document fetch, processing, retry, search helpers
- Test: `test/mk-04-library-search-api.test.mjs`
- Design: `docs/architecture/MK-04_LIBRARY_UX.md`

## MK-06 v1 (2026-12-03) — programme cross-app

- `personalKnowledgeTaskContext.js` — Tasks & Study call `getAuthorizedKnowledge` only
- Tasks store `sourceDocIds`; intelligence + chat + execution artifacts use citations block
- Workspace API/UI: `knowledge` panel on Details & Progress (Work + Study)
- Test: `test/mk-06-cross-app-tasks.test.mjs`
- Design: `docs/architecture/MK-06_CROSS_APP_INTEGRATION.md`

## MK-07 v1 (2026-12-03) — memory provenance

- Firestore `personalKnowledge/{uid}/memories/{memoryId}`
- `personalKnowledgeMemoryService.js` — infer provenance via `getAuthorizedKnowledge`
- APIs + Sarah digest for confirmed memories with citation refs
- Sarah App sync on approve/edit/remove when signed in
- Test: `test/mk-07-memory-provenance.test.mjs`
- Design: `docs/architecture/MK-07_MEMORY_PROVENANCE.md`

## MK-09 v1 (2026-12-03) — security & acceptance

- `DELETE /api/personal-knowledge/documents/:docId` — metadata, chunks, job, bytes, Storage when configured
- Cross-uid isolation + `sarahMayUse` + delete + task linkage in `test/mk-09-acceptance.test.mjs`
- PDF injection guard line in Personal Sarah system prompt
- Sarah App: library **Delete** chip + **MK‑09 sign-off checklist** (localStorage progress)
- Manual checklist: `scripts/mk-09-acceptance-demo.mjs`
- Design: `docs/architecture/MK-09_SECURITY_ACCEPTANCE.md`

## MK-08 v1 (2026-12-03) — network sharing

- `personalKnowledgeShareService.js` + consent scope `my_knowledge_share`
- Shares API; `askCompanySarahOnNetwork` injects scoped My Knowledge excerpt when consent active
- `getAuthorizedKnowledge` supports `sectionKeys` filter
- Live bridge: share catalog, create, list, revoke
- Sarah App: in-app **share picker** (Discover search, catalog checkboxes, revoke list)
- Test: `test/mk-08-network-sharing.test.mjs`
- Design: `docs/architecture/MK-08_NETWORK_SHARING.md`

## Programme — STE (Tasks Execution & Orchestration) v1

- **STE-00** audit: `docs/architecture/STE-00_ENGINEERING_AUDIT.md`
- **STE-01…08 v1 shipped:** `docs/architecture/STE_IMPLEMENTATION_STATUS.md` — capability registry, execution engine, activity events, Personal Sarah task/activity tools, acceptance test `test/ste-08-acceptance.test.mjs`

## Still outstanding (post PSP-02)

- OCR for images; legacy `.doc` extraction
- OpenAI embedding index (optional upgrade from semantic-lite)
- Conversation → My Knowledge write-back (learn from chat product slice)
- MC ops view for document failures / storage (no private content)