# PSI Programme — working report for Astra

**Prepared by:** Cursor (implementation)  
**Date:** 2026-12-04  
**Audience:** Astra (tech director) · Spencer (product sign-off)  
**Production:** Personal Sarah on Railway + Sarah App (Netlify)

---

## 1. Executive summary

Spencer reported that Personal Sarah described herself as a weak, task-only chatbot versus ChatGPT. PSI traced that to **prompt/orchestration** (700-token cap, missing self-knowledge), not a separate “lesser” model.

**PSI-00 through PSI-08 v1** are implemented in-repo, unit-tested, and deployed. Sarah should now use accurate capability identity, tiered models, longer replies, conversation continuity, memory/drafting tools, specialist guidance, partial voice (record + Listen/TTS), and a repeatable scorecard harness.

**Programme closure** still depends on Spencer UAT, optional live benchmark evidence, and production model-tier decisions—not on further code for the v1 scope.

---

## 2. Origin and central question

**Trigger:** Long Personal Sarah thread where Spencer asked about capacity vs ChatGPT, legal/medical depth, voice, and a “brief for Cursor.”

**Astra’s framing (accepted):** Distinguish **model** vs **orchestration** vs **tools/data**. Do not treat product limits as permanent “AI brain” limits.

**PSI-00 answer:** Same OpenAI API family (`OPENAI_MODEL` or default `gpt-4o-mini`); high severity on **`max_tokens: 700`**; prompt lacked capability identity; tools (MK, network, news, STE) existed but were not reflected in meta answers.

---

## 3. Phase deliverables

### PSI-00 — AI architecture audit (done)

| Item | Detail |
|------|--------|
| Audit doc | `docs/architecture/PSI-00_AI_ARCHITECTURE_AUDIT.md` |
| Capability identity | `services/sarah/personal/personalSarahCapabilityIdentity.js` → `buildPersonalSarahCapabilityBlock()` |
| Completion tokens | `PERSONAL_SARAH_MAX_COMPLETION_TOKENS` default **2048** (max 4096) in orchestrator |
| Programme index | `docs/architecture/PSI_PROGRAMME.md` |
| Test | `test/psi-00-capability-prompt.test.mjs` |

### PSI-01 — Model strategy & benchmarks (v1)

| Item | Detail |
|------|--------|
| Policy | `personalSarahModelPolicy.js` — ops `OPENAI_MODEL` → `premiumModels` / `PERSONAL_SARAH_ALL_PREMIUM` → premium/default models |
| Quota API | `GET /api/personal-sarah/quota` → `intelligence.modelTier`, `premiumModels`, `maxCompletionTokens`, `voice` |
| Work runner | Same model policy via entitlements (not raw env only) |
| Catalogue | Non-free RS02 Sarah SKUs: `premiumModels: true` in `catalogueService.js` |
| Benchmark | `scripts/psi-01-intelligence-benchmark.mjs`, `psi01BenchmarkScenarios.js` |
| Doc | `docs/architecture/PSI-01_MODEL_STRATEGY.md` |
| Tests | `test/psi-01-model-policy.test.mjs`, `test/psi-01-scenarios.test.mjs` |
| **Open** | Live benchmark JSON on Spencer env (`--live`); tier env on Railway |

### PSI-02 — Conversational intelligence (v1)

| Item | Detail |
|------|--------|
| Module | `services/sarah/personal/psi/conversationIntelligence.js` |
| Behaviour | Windowed history (`PERSONAL_SARAH_HISTORY_TURNS`, default 28), rolling `psiConversationSummary`, cross-session block from recent chats, PSI-02 rules in system prompt |
| Orchestrator | Summary refresh + persist after each turn |
| Test | `test/psi-02-conversation.test.mjs` |

### PSI-03 — Creative / professional generation (v1)

| Item | Detail |
|------|--------|
| Tool | `draftStructuredDocument` — proposal, email, report, bio, cover letter, marketing, creative (markdown JSON from model) |
| STE | Existing `createPersonalTask`, `listExecutionCapabilities`, task workspace unchanged; chat drafting is additive |

### PSI-04 — Knowledge & research (v1)

| Item | Detail |
|------|--------|
| Prompt layer | `PSI_RESEARCH_RULES_BLOCK` in `psi/specialistGuidance.js` |
| Runtime | Existing MK tools + `searchOpenWeb` / news / world memory (no new retrieval engine in PSI-04) |

### PSI-05 — Personal memory (v1)

| Item | Detail |
|------|--------|
| Tools | `listPersonalMemories`, `savePersonalMemory` → MK Understanding (`personalKnowledgeMemoryService.js`) |
| Digest | Existing `buildUnderstandingMemoryDigest` in context |

### PSI-06 — Specialist intelligence (v1)

| Item | Detail |
|------|--------|
| Detect | `detectSpecialistDomain()` — legal / medical / financial keywords |
| Inject | `buildSpecialistGuidanceBlock()` with jurisdiction from profile country |
| Test | `test/psi-06-specialist.test.mjs` |

### PSI-07 — Voice intelligence (v1, partial)

| Item | Detail |
|------|--------|
| APIs | `GET /api/personal-sarah/voice/config`, `POST .../voice/transcribe`, `POST .../voice/speak` |
| Server | Whisper via existing `transcribeAudio`; TTS `tts-1` + `PERSONAL_SARAH_TTS_VOICE` |
| Client | **Listen** on assistant bubbles; voice note record → compose → existing media upload pipeline |
| **Not v1** | Duplex streaming, interrupt, hands-free assistant |

### PSI-08 — Evaluation scorecard (v1)

| Item | Detail |
|------|--------|
| Scenarios | `psi/psi08Scorecard.js` — PSI-01 set + memory/research extras |
| Acceptance | `node scripts/psi-08-acceptance.mjs` (unit); `--live` for benchmark |
| Test | `test/psi-08-scorecard.test.mjs` |

Full path index: `docs/architecture/PSI-02-08_IMPLEMENTATION_STATUS.md`.

---

## 4. Capability identity — iterations after deploy

Sarah’s post-deploy meta answers improved (no “inherently less creative”) but still:

- Framed chat as secondary to “task-oriented” focus.
- Said “until PSI-07 is enabled” for voice (incorrect — Listen/TTS v1 live).
- Roadmap answers used generic “integrate advanced reasoning algorithms.”

**Prompt updates** (same file, multiple deploys):

- Explicit tools: drafting, memory, premium tier, PSI-07 live vs duplex gap.
- Scripts: **“Can we talk like ChatGPT now?”** → yes for normal dialogue.
- Scripts: **“What to develop next?”** — only real gaps; forbid fake “reasoning algorithm” roadmap.
- Tests extended in `psi-00-capability-prompt.test.mjs`.

**Recommendation for Astra:** Meta-answer quality is **prompt-governed**; regression scenarios in PSI-08 should include Spencer’s two meta prompts.

---

## 5. Production deploys (session record)

| Target | URL / id | Notes |
|--------|----------|--------|
| Railway `ziricai` | `https://ziricai-production.up.railway.app` | Multiple deploys; latest capability work ≈ `d203274d-b640-44a1-a7c2-d218e21fccac` (verify `railway status`) |
| Sarah App Netlify | `https://sarah.ziricai.com` | PSI-07 Listen UI + mic fix ≈ `6b1303727182f5e1c9c5dab3` |

**Deploy pattern:** `railway up --detach` (API); `node scripts/sync-sarah-app-ux-from-users.mjs` + `npm run deploy:sarah` (client).

---

## 6. Sarah App microphone fix (2026-12-04 evening)

**Symptom:** Mic button → “Could not access the microphone.”

**Cause:** `users/netlify.toml` had `Permissions-Policy: microphone=()` which **denies microphone for the entire origin** regardless of browser permission.

**Fix:** `microphone=(self)`; clearer `getUserMedia` error toasts; `MediaRecorder` mime fallback in `users/js/app.js`.

---

## 7. Verification commands

```bash
node scripts/psi-08-acceptance.mjs
node scripts/psi-08-acceptance.mjs --live   # needs OPENAI_API_KEY
node scripts/psi-01-intelligence-benchmark.mjs --out docs/architecture/evidence/psi-08-live.json
```

---

## 8. Spencer / product decisions (from PSI-00 audit)

| Decision | Status |
|----------|--------|
| Production `OPENAI_MODEL` vs tier split (mini free / gpt-4o premium) | Pending benchmark + Spencer |
| Token budget per tier beyond 2048 default | Open |
| Voice phase 2 vs specialist depth priority | Open |
| Programme sign-off after UAT | Pending |

---

## 9. Explicitly not in PSI v1 (future hardening)

- LLM-as-judge benchmark scoring; CI gate on scorecard
- Second-model rolling session summaries
- Duplex / interrupt voice (PSI-07 phase 2)
- Auto memory extraction without user consent
- Infinite verbatim cross-chat log in one prompt

---

## 10. Dependencies acknowledged

- **MK** baseline and tools (pre-existing; PSI-04 integrates via prompt + existing tools)
- **STE v1** (task tools, activity, capabilities registry)
- **RS02** entitlements for `premiumModels`

PSI did not replace MK/STE programmes; it layers Personal Sarah intelligence and honest self-description.

---

## 11. Suggested Astra review checklist

1. Confirm meta-prompt scripts match product narrative Spencer wants.
2. Approve premium model gating for paid SKUs in production.
3. Prioritise PSI-07 phase 2 vs PSI-08 CI vs MK depth.
4. Add Spencer’s meta Q&A to mandatory scorecard if not already covered.
5. Sign-off when Spencer UAT + optional `psi-08-live.json` evidence attached.

---

*Related docs: `PSI-00_AI_ARCHITECTURE_AUDIT.md`, `PSI-01_MODEL_STRATEGY.md`, `PSI_PROGRAMME.md`.*