# MK-03 — Retrieval benchmark

**Parent:** [MK-03_RETRIEVAL_INTELLIGENCE.md](./MK-03_RETRIEVAL_INTELLIGENCE.md)  
**Policy:** No embedding index or vector database until this benchmark shows hybrid-lite fails the bar.

## Current baseline

| Mode | Implementation | Version |
|------|----------------|---------|
| Hybrid-lite | `getAuthorizedKnowledge` → section keyword + doc chunk TF-cosine + keyword fallback | `mk-03-hybrid-lite-v1` |
| Embeddings | Not deployed | — |

## How to run

```bash
node scripts/mk-03-retrieval-benchmark.mjs
node test/mk-03-retrieval-citations.test.mjs
```

The script seeds an in-memory corpus (3 synthetic documents), runs a fixed query set, and reports **Precision@3** (whether the expected `docId` or `sectionKey` appears in top 3 citations).

## Decision bar (v1)

| Metric | Hybrid-lite must achieve | If below |
|--------|--------------------------|----------|
| Precision@3 on golden set | ≥ 80% | Design embedding pilot; re-benchmark |
| p95 retrieval latency (local) | &lt; 250 ms on golden set | Optimise chunk scan cap / index |

## Embedding pilot (when approved)

1. Same golden set in `scripts/mk-03-retrieval-benchmark.mjs` with `--embeddings` (requires `OPENAI_API_KEY`).  
2. Compare Precision@3, p95, estimated cost per 1k queries.  
3. Record outcome in this file before any vector store selection.

## Golden queries (in-script)

| Query | Expected source type |
|-------|----------------------|
| qualifications matric | document `cert` or section `education` |
| Rustenburg platinum | document `cv` |
| retail business revenue | document `plan` |
| career engineer | document `cv` |