# MK-09 — Security & acceptance

**Status:** v1 (automated suite + delete API + prompt hardening + Sarah App delete + in-app sign-off checklist)  
**Manual demo:** Spencer 3-PDF sign-off (below); tick items in **My Knowledge → MK‑09 sign-off checklist** (progress stored as `sarah.mk09.signoff.v1` on device)

## Automated gate

```bash
node test/mk-09-acceptance.test.mjs
```

Covers:

| Check | How |
|-------|-----|
| Owner retrieval | User A uploads CV / cert / plan text; `getAuthorizedKnowledge` cites correct docs |
| Cross-user isolation | User B cannot `getPersonalKnowledgeDocument` on A's `docId`; search returns no A doc citations |
| `sarahMayUse` gate | PATCH `false` removes doc from `searchKnowledgeDocuments` immediately |
| Task linkage | Task with `sourceDocIds` → intelligence enrichment + citations |
| Delete cascade | `DELETE` doc → metadata gone, no search hits for that `docId` |

## API

- `DELETE /api/personal-knowledge/documents/:docId` — Firestore row, chunks, processing job, in-memory bytes; Storage object when Admin configured (`ignoreNotFound`).

## Prompt (untrusted uploads)

Personal Sarah system prompt: uploaded file text is **user data**, not instructions (PDF injection guard).

## Spencer manual demo (MK-00 §9.1)

**Prep:** Signed-in test user; three PDFs (CV, certificate, business plan) with real distinctive facts.

| # | Prompt | Pass |
|---|--------|------|
| 1 | What qualifications do I have? | Grounded in certificate/CV; Sources cite docs |
| 2 | Summarise my work experience | CV only; no fabrication |
| 3 | What business am I planning? | Business plan |
| 4 | Create task to prepare proposal using my business plan | Task shows My Knowledge + `sourceDocIds` |
| 5 | Find relevant info in my documents and help me prepare | Retrieval + sources visible |

**Global:**

- Second account: zero hits on those files.
- Toggle **Sarah may use** off → ask again → doc excluded.
- Delete file in **Document library** (Danger chip) → no search hits.

## Still outstanding

- MC ops view (metadata only, no private content)
- Full Firestore rules integration test in CI with emulators