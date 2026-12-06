# MK-06 — Cross-app My Knowledge integration

**Status:** v1 shipped  
**Depends on:** MK-03 `getAuthorizedKnowledge`

Programme **MK-06** (not to be confused with PSP-02 permissions UI).

## Delivered

| Surface | Behaviour |
|---------|-----------|
| `personalKnowledgeTaskContext.js` | Single adapter: query building, `fetchAuthorizedKnowledgeForTask`, plan + chat blocks |
| Task create | `sourceDocIds` on task body; optional pin to specific documents |
| Task intelligence | `applyTaskIntelligence` enriches `meta.knowledgeCitations`, `knowledgeSourcesBlock`, merges `sourceDocIds` |
| Task workspace API | `GET .../workspace` returns `knowledge` summary |
| Task chat | Injects ephemeral `taskKnowledgeBlock` into Personal Sarah system prompt |
| Task execution artifacts | Research/draft/application bodies include **My Knowledge sources** |
| Sarah Work Tasks + Study | Shared workspace UI section **My Knowledge** on Details / Progress |
| Domain | `domain: 'study'` persisted on task rows |

## API (consumer)

```json
POST /api/personal-sarah/tasks
{
  "title": "Prepare proposal",
  "sourceDocIds": ["doc_..."],
  "domain": "study"
}
```

`POST /api/personal-sarah/tasks/:id/intelligence` re-runs retrieval enrichment.

## Not in v1

- UI doc picker on task create (pass `sourceDocIds` via API / future form)
- Automatic task create from chat with doc linkage (MK-09 acceptance scenario)
- Embedding index

## Tests

`node test/mk-06-cross-app-tasks.test.mjs`

## Acceptance (Spencer)

1. Upload a text/PDF with distinctive phrase.
2. Create task (Work or Study) whose title/notes match that phrase — or pass `sourceDocIds`.
3. Open workspace → **Details** or **Progress** → **My Knowledge** shows citations.
4. Message Sarah in task chat — reply should ground in snippet (when OpenAI configured).