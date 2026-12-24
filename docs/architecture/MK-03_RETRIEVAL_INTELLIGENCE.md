# MK-03 — Retrieval intelligence (design scaffold)

**Status:** v1 hybrid-lite + citations shipped (2026-12-03). Embeddings gated by [MK-03_RETRIEVAL_BENCHMARK.md](./MK-03_RETRIEVAL_BENCHMARK.md).  
**Parent:** [MK-00_MY_KNOWLEDGE_ARCHITECTURE_BASELINE.md](./MK-00_MY_KNOWLEDGE_ARCHITECTURE_BASELINE.md)

## Canonical API (approved interface)

```js
/**
 * @typedef {Object} KnowledgeCitation
 * @property {'section'|'document'|'chunk'} kind
 * @property {string} [sectionKey]
 * @property {string} [docId]
 * @property {number} [chunkIndex]
 * @property {string} fileName
 * @property {string} snippet
 * @property {number} score
 */

/**
 * @param {string} uid
 * @param {string} query
 * @param {{
 *   scope?: 'all'|'sections'|'documents',
 *   collections?: string[],
 *   docIds?: string[],
 *   limit?: number,
 * }} [opts]
 * @returns {Promise<{
 *   query: string,
 *   sections: object[],
 *   documents: object[],
 *   chunks: object[],
 *   citations: KnowledgeCitation[],
 *   meta: { partial?: boolean, denied?: string[] },
 * }>}
 */
export async function getAuthorizedKnowledge(uid, query, opts) {}
```

**Implementation file (scaffold):** `services/users/personalKnowledgeRetrievalService.js`

**Consumers (planned):**

| Consumer | Phase |
|----------|-------|
| `executePersonalSarahKnowledgeTool` (`searchMyKnowledge`, etc.) | MK-03 refactor |
| Sarah Tasks | MK-06 |
| Sarah Study | MK-06 |

## Hybrid retrieval plan

1. **Baseline:** existing `searchMyKnowledgeSections` + `searchKnowledgeDocuments` (chunk + keyword).  
2. **Benchmark:** `docs/architecture/MK-03_RETRIEVAL_BENCHMARK.md` (to create at MK-03 kickoff).  
3. **Optional:** embedding index only if benchmark clears bar.

## Citations

Tool results and Sarah replies should include `citations[]` from `getAuthorizedKnowledge` — MK-03 delivery criterion.