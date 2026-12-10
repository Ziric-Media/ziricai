# PSI — programme acceptance status

**Overall:** **Deployed — awaiting acceptance** (v1 code released; production behaviour not signed off)

**Git:** branch `recovery/sarah-tasks-integration`, commit `1b3a5fe` (2026-12-04)

| Area | Development v1 | Production acceptance |
|------|----------------|------------------------|
| PSI-00 — Intelligence audit | Completed | N/A (doc + prompt) |
| PSI-01 — Model policy | Tiered models + quota API | **Open** — Railway env + Spencer tier check |
| PSI-02 — Conversation | Windowing, summaries, 2048 tokens | **Open** — UAT follow-ups in new chat |
| PSI-03 — Documents | `draftStructuredDocument` | **Open** — UAT drafting quality |
| PSI-04 — Research | Citation rules + existing tools | **Open** — UAT sources behaviour |
| PSI-05 — Memory | `listPersonalMemories` / `savePersonalMemory` | **Open** — UAT remember/recall |
| PSI-06 — Specialist | Legal/medical/financial blocks | **Open** — UAT depth + disclaimers |
| PSI-07 — Voice | APIs, Listen, mic policy | **Open** — UAT record + Listen; **duplex not in v1** |
| PSI-08 — Evaluation | Unit acceptance script | **Open** — live benchmark JSON + CI |

## Production endpoints (verify against these)

| Surface | URL |
|---------|-----|
| API | https://ziricai-production.up.railway.app |
| Sarah App | https://sarah.ziricai.com |
| Health | `GET /api/health` |
| Quota (auth) | `GET /api/personal-sarah/quota` → `intelligence.*`, `voice` |

## Deploy references (session record — re-verify in Railway/Netlify UI)

| Deploy | ID / note |
|--------|-----------|
| Railway `ziricai` (PSI API) | `d203274d-b640-44a1-a7c2-d218e21fccac` (capability prompts); earlier PSI bundle `cc116467-…` |
| Netlify Sarah (Listen + mic) | `6b1303727182f5e1c9c5dab3` (`microphone=(self)` in `users/netlify.toml`) |

**Note:** `railway status` / Netlify deploy list is authoritative if IDs have been superseded.

## Source of truth for Astra

1. **Working report:** `docs/architecture/PSI_PROGRAMME_WORKING_REPORT_ASTRA.md` — full deliverables, checklist §11, gaps.
2. **Phase index:** `docs/architecture/PSI_PROGRAMME.md`
3. **PSI-00 audit:** `docs/architecture/PSI-00_AI_ARCHITECTURE_AUDIT.md`
4. **PSI-01 ops:** `docs/architecture/PSI-01_MODEL_STRATEGY.md`
5. **PSI-02–08 v1 scope:** `docs/architecture/PSI-02-08_IMPLEMENTATION_STATUS.md`

## Verification commands (no code change required first)

```bash
node scripts/psi-08-acceptance.mjs
node scripts/psi-08-acceptance.mjs --live
# optional evidence file:
node scripts/psi-01-intelligence-benchmark.mjs --out docs/architecture/evidence/psi-08-live.json
```

## Outstanding before PSI accepted

1. Spencer UAT in Sarah App (demonstrate, don’t only describe).
2. Live benchmark JSON attached to repo evidence folder.
3. Production model-tier env verified on Railway.
4. PSI-07 phase 2 (duplex voice) — **future**, not blocking v1 acceptance if scoped as partial.
5. PSI-08 wired into CI (non-blocking job acceptable for first pass).

## Principle (acceptance bar)

Sarah must **demonstrate** capabilities via tools and behaviour, **know** honest limits, and **explain** the difference vs generic chat — especially in meta questions about ChatGPT, voice, and professionals.

**Next stage:** PSI Production Verification & Spencer UAT — failures logged with screenshot, quota JSON, and message transcript.

## Parallel track — Sarah Web Intelligence (SWI-WEB)

**SWI-WEB-00** read-only audit complete: [SWI-WEB-00_RESEARCH_ENGINE_AUDIT.md](./SWI-WEB-00_RESEARCH_ENGINE_AUDIT.md). Example failure **SWI-REG-001** (Harare braiding prices) is recorded in [PSI_UAT_SHEET_SPENCER.md](./PSI_UAT_SHEET_SPENCER.md) Appendix C — **does not** gate PSI acceptance; drives post-PSI research-engine work.