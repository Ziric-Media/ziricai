# SDP-04 — Research-to-PDF and citations

**Status:** implemented (2026-12-07)  
**Depends on:** [SDP-03_CHAT_AND_DOCUMENTS_HUB.md](./SDP-03_CHAT_AND_DOCUMENTS_HUB.md)

---

## 1. Scope

| Feature | Detail |
|---------|--------|
| **Planner / validator** | `planResearchDocument` before PDF bytes are rendered |
| **Strict type** | `research_report` — required sections + ≥2 `sources[]` |
| **Soft types** | `feasibility_study`, `formal_report` — warnings, not hard fail on sources |
| **Source register** | Normalized, deduped; auto-appends `## References` if missing |
| **PDF** | Research integrity callout on first body page; numbered references when appended |
| **Prompt** | `SDP_RESEARCH_DOCUMENT_RULES_BLOCK` in Personal Sarah system prompt |
| **Tool errors** | `SDP_RESEARCH_VALIDATION` returned to model with `errors[]` / `warnings[]` |

---

## 2. Required markdown (`research_report`)

| Section | Purpose |
|---------|---------|
| `## Executive summary` | Brief for the reader |
| `## Key findings (sourced facts)` | Evidence with `[1]`, `[2]` inline cites |
| `## Assumptions and limitations` | Non-verified material |
| `## Recommendations` | Sarah’s advice, not fact |
| `## References` | Or omit if `sources[]` will generate it |

`sources[]` entries: `title`, `url`, optional `kind` (`web`, `my_knowledge`, `news`), `accessedAt`.

---

## 3. Modules

| Path | Role |
|------|------|
| `services/sarah/document/sdpResearchDocumentPlanner.js` | Rules block, validate, normalize sources |
| `services/users/personalSarahDeliverableService.js` | Invokes planner on create |
| `services/sarah/document/sdpPdfRenderer.js` | Integrity callout, duplicate-safe references |
| `services/sarah/personal/personalSarahOrchestrator.js` | Injects SDP research rules |

Deliverable metadata: `researchMeta.sourceCount`, `validationWarnings`, client `sourcesLabel`.

---

## 4. Verification

```bash
node test/sdp-04-research-validation.test.mjs
node test/sdp-01-pdf-deliverable.test.mjs
```

**Spencer UAT**

1. Ask: *Research renewable energy in South Africa and prepare a research report PDF.*  
2. If Sarah skips sources, tool should fail — she should search the web and retry with `sources[]`.  
3. Open PDF — integrity callout + numbered references; assumptions section present.

---

## 5. Next — SDP-05

Done — [SDP-05_TASKS_RESEARCH_PDF.md](./SDP-05_TASKS_RESEARCH_PDF.md) (STE research tasks → PDF on Progress).