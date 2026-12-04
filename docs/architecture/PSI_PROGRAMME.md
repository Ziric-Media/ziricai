# PSI — Personal Sarah Intelligence Enhancement Programme

**PSI-00:** `PSI-00_AI_ARCHITECTURE_AUDIT.md` (2026-12-04)  
**Immediate fix:** capability identity prompt + `PERSONAL_SARAH_MAX_COMPLETION_TOKENS` (default 2048)

| Phase | Focus | Status |
|-------|--------|--------|
| PSI-00 | AI architecture audit | **Done** |
| PSI-01 | Model strategy & reasoning benchmarks | **v1** — `PSI-01_MODEL_STRATEGY.md`, policy, benchmark script |
| PSI-02 | Conversational intelligence | **v1** — windowed history, summaries, cross-chat block |
| PSI-03 | Creative / professional generation | **v1** — `draftStructuredDocument` + STE tasks |
| PSI-04 | Knowledge & research | **v1** — citation/research prompt layer + tools |
| PSI-05 | Personal memory | **v1** — memory tools → Understanding |
| PSI-06 | Specialist (medical/legal/financial) | **v1** — domain detect + jurisdiction blocks |
| PSI-07 | Voice intelligence | **v1** — transcribe/TTS APIs + Listen UI (no duplex) |
| PSI-08 | Evaluation scorecard | **v1** — `psi-08-acceptance.mjs` + extended scenarios |

**Dependency:** MK baseline + STE v1 shipped; PSI does not block recovery UAT.