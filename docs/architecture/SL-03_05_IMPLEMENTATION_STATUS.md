# SL-03 — SL-05 implementation status

**Date:** 2026-12-08 (completed pass — Tasks Work-only UI, Practice list, profile gate, ingest script)  
**Depends on:** [SL-01](./SL-01_PRODUCT_AND_ARCHITECTURE.md) (Accepted), [SL-02](./SL-02_UX_DESIGN.md) (Accepted)

## Delivered in repo

| Phase | Status | Notes |
|-------|--------|--------|
| **SL-03** | **v1** | Seed `data/education/caps-za-g10-life-sciences-v0.json` (5 topics); `curriculumStore.js`; `GET /api/platform/education/*` |
| **SL-04** | **v1** | FSM, integrity classifier, `personalSarahLearningService`, Learn chat route, tools, orchestrator blocks; `meta.autonomy` on `study.assist.v1` |
| **SL-05** | **v1** | Learning panel, home card, drawer link, `sarah-learning.mjs`, Study under Learning, Tasks = Work only |

## Tests

```bash
node --test test/sl-03-curriculum-search.test.mjs test/sl-04-learning-core.test.mjs
```

## Deploy

- **Railway API** — learning routes + curriculum bootstrap  
- **Netlify Sarah** — sync `users/` → prototype + deploy  

## Spencer UAT (short)

1. Sign in → Home → **Sarah Learning** card or drawer.  
2. **My Subjects** → save Grade 10 + Life Sciences.  
3. **Talk to Sarah** → topic “photosynthesis” → phase chip + chat.  
4. **Submit answer** on practice card when shown.  
5. **Sarah Study** from Learning home (not Tasks chooser).  
6. **Tasks** segment → Work only + link to Learning.

## Follow-on

- SL-03b Firestore curriculum mirror  
- SL-04 richer marking (LLM structured assess)  
- SL-06 image homework path  
- SL-07 pilot metrics