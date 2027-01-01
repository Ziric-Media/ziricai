# Sarah All-Modules Access — programme outline (local)

**Status:** Scoping — **not** part of PSI acceptance  
**Agreed:** 2026-12-04 (Spencer · Astra · Cursor)  
**Principle:** Personal Sarah understands the user’s **authorised** digital environment, retrieves information, coordinates work, performs **permitted** actions, and explains status across the ecosystem — via **capabilities and tools**, never unrestricted datastore access.

## Relationship to PSI

| | PSI-00–08 v1 | This programme |
|---|----------------|----------------|
| Goal | Better intelligence + honesty + partial tools | Full module coverage |
| Gate | UAT + `psi-08-live.json` | TBD after PSI accepted |
| Matrix | Appendix B in `PSI_UAT_SHEET_SPENCER.md` (recon only) | Becomes delivery backlog |

## Sequencing (preserved direction)

1. **Complete PSI acceptance** — no scope expansion into all-modules work.
2. **Continue MK** — including programme MK-06 cross-app (`MK-06_CROSS_APP_INTEGRATION.md`).
3. **STE** — Reconcile STE-00 audit with current Tasks/Work + STE v1 on branch.
4. **Define SARAH-MODULE-ACCESS** — capability map per module (K/R/A/Ac/N dimensions).
5. **Activity & Context Engine** — shared consumer event ingest + query; STE-06 as foundation candidate.
6. **Per-module integration** — authorised tools/APIs; explicit approvals for financial/external actions.

## Assessment dimensions (every module)

| Dimension | Verify |
|-----------|--------|
| Knowledge | Relevant module information retrievable |
| Read access | User’s authorised records |
| Action access | Permitted operations |
| Activity awareness | Current status + history explained accurately |
| Navigation | User guided to correct app surface |

**Classifications:** Verified working · Partially working · Tool exists, invocation failed · API exists, no tool · Not implemented · Not tested.

## Explicit non-goals

- Sarah UI showing a tab ≠ module access (document separately).
- PSI scorecard must not be overloaded with module-access rows.
- No production config or deploy as part of matrix recon.

## Next artefact

**PSI-ACCEPT-01** — verification + evidence capture for PSI only.  
**SARAH-MODULE-ACCESS-00** (future) — programme brief from filled Appendix B matrix.