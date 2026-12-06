# MK-07 — Memory provenance (Sarah's Understanding)

**Status:** v1 shipped  
**Depends on:** MK-03 citations, Firestore `personalKnowledge/{uid}/memories`

## Model

| Field | Purpose |
|-------|---------|
| `memoryId` | Server id `mkmem_*` |
| `provenance.origin` | `user` \| `chat` \| `knowledge` |
| `provenance.citations` | Normalised refs (`section:…`, `doc:…#chunk:…`) |
| `provenance.sourcesBlock` | Same block as My Knowledge search |
| `confidence` | `confirmed` \| `needs_confirmation` \| `possibly_outdated` |

## API

- `GET /api/personal-knowledge/memories`
- `POST /api/personal-knowledge/memories`
- `PUT /api/personal-knowledge/memories/:memoryId`
- `DELETE /api/personal-knowledge/memories/:memoryId`
- `POST /api/personal-knowledge/memories/infer-provenance`

On approve (`inferProvenance: true`), server runs `getAuthorizedKnowledge` (or pinned section/doc) and attaches citations.

## Sarah prompt

`buildUnderstandingMemoryDigest` injects confirmed memories + ref list into `buildPersonalSarahContext`.

## Sarah App

When signed in, **Sarah's Understanding** loads from API; approve/edit/remove sync to server. Provenance line shown per memory.

## Not in v1

- Auto-create memories from every chat turn
- MC memory ops view
- Mandatory provenance for `origin: user` chat-only notes (allowed with empty citations)

## Test

`node test/mk-07-memory-provenance.test.mjs`