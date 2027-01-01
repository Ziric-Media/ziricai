# MK-04 — My Knowledge library UX (Sarah App)

**Status:** v1 shipped (in-app library + Ask + preview + processing poll)  
**Depends on:** MK-02 (processing), MK-03 (`getAuthorizedKnowledge`)

## Delivered

| Capability | Implementation |
|------------|----------------|
| Server document list | `GET /api/personal-knowledge/documents` → Sarah App **Document library** |
| Processing visibility | Status pills (`queued`, `processing`, `indexed`, `failed`); 3s poll while processing |
| Retry failed ingest | `POST .../documents/:docId/retry` → **Retry** button |
| Preview | `GET .../documents/:docId` → modal with `textPreview` + metadata |
| Ask My Knowledge | `POST /api/personal-knowledge/search` → same facade as Sarah tools |
| Live bridge | `fetchPersonalKnowledgeDocument`, processing, retry, `searchPersonalKnowledge` |

## Not in v1 (later gates)

- Collections / folders
- Full-text download or PDF render in-app
- Delete document API + UI cascade
- Embedding-powered rank in UI (MK-03 benchmark gate unchanged)

## Acceptance (Spencer)

1. Sign in → My Knowledge → upload a `.txt` → library shows **Processing** then **Indexed**.
2. **Preview** shows extracted snippet.
3. **Ask My Knowledge** query matches upload text; sources block appears.
4. Force fail (unsupported type) → **Retry** restarts job (MK-02).

## Deploy

- API: Railway (`personalKnowledgeRoutes` search route).
- Sarah App: `npm run deploy:sarah` (Netlify).