# SDP-05 — Sarah Tasks long research → PDF

## Goal

Research **execution** tasks (STE) gather open-web sources, build SDP-04 `research_report` markdown, and produce a **downloadable PDF** deliverable linked to the task — not chat-only output.

## Capability chain

| Step | Capability | Output |
|------|------------|--------|
| 1 | `research.v1` | Open-web gather + SDP markdown draft on `task.meta.sdpResearchDraft` |
| 2 | `document.research.pdf.v1` | `createPersonalSarahPdfDeliverable` with `taskId` |

`resolveCapabilityIdsForTask` appends the PDF step for `taskType: research` unless `meta.sdpResearchPdf === false`.

## Key modules

- `services/sarah/document/sdpTaskResearchService.js` — query, `searchOpenWeb`, compose markdown, validate via `planResearchDocument`.
- `services/sarah/ste/capabilityHandlers.js` — handlers for both capabilities.
- `services/sarah/ste/taskExecutionEngine.js` — final `meta` merge reads fresh task (preserves `sdpResearchDraft`).
- `users/js/sarah-task-workspace.mjs` — **Download PDF** on Progress deliverables.

## User flow

1. Create a **research** task (`taskKind: execution`, `taskType: research`).
2. Assign to Sarah → **Go ahead** when prompted (`awaiting_approval`).
3. Execution runs → lifecycle `awaiting_review`.
4. Open **Progress** → **Download PDF** (same API as chat My Documents).

## Tests

```bash
node test/sdp-05-task-research-pdf.test.mjs
node test/ste-08-acceptance.test.mjs
```

SDP-05 tests use `searchOverride` / disabled open-web; live UAT should confirm real search hits.

## Next

- **SDP-06** — My Knowledge / company inject into research tasks.
- **SDP-07** — security + history acceptance.