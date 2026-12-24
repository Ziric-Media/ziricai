# PSI-00 — Personal Sarah AI architecture audit

**Status:** read-only audit (2026-12-04)  
**Branch context:** `recovery/sarah-tasks-integration` (local)  
**Central question:** Is Sarah less capable because of the **model**, **prompt/orchestration**, or **missing tools/data**?

---

## 1. Executive answer

| Factor | Finding | Severity |
|--------|---------|----------|
| **Model** | Single OpenAI chat model per request; default **`gpt-4o-mini`** if `OPENAI_MODEL` unset | Medium — configurable without code change |
| **Orchestration** | **`max_completion_tokens: 700`** caps reply length; **5** tool rounds max; demo mode without API key | **High** for long legal/medical/creative answers |
| **Prompt / voice** | System prompt undersold Sarah vs ChatGPT; polish step strips “according to…” (intentional voice) | **High** for *meta* answers about capacity |
| **Tools & data** | Rich tool surface (MK, network, news, open web, STE tasks/activity); session history in-thread | Strength — often **not mentioned** when user asks “what can you do?” |
| **Cross-session memory** | Profile + MK digest + Understanding memories per turn; **no** unbounded chat log across all sessions in prompt | Medium — fix via PSI-05, not new model |
| **Voice** | **Voice notes** → media upload → transcription caption in chat; **no** server STT/TTS streaming | Product gap (PSI-07), not LLM gap |

**Spencer’s transcript:** Sarah described herself as a basic task bot with innate limits on creativity, reasoning, and learning. That is **misaligned** with the stack: the same API can power strong general replies; gaps are mainly **token cap**, **self-description rules**, and **product integrations** (voice, specialist verification).

---

## 2. Model configuration

| Surface | File | Model | Notes |
|---------|------|-------|-------|
| Personal Sarah chat | `personalSarahOrchestrator.js` | `process.env.OPENAI_MODEL \|\| "gpt-4o-mini"` | Tools: full `PERSONAL_SARAH_TOOL_DEFINITIONS` |
| Sarah Work runner steps | `personalSarahWorkRunner.js` | Same env | Separate prompts per work step |
| Tenant Company Sarah | `services/openai.js` `askAIWithTools` | Same env | Tenant scope |
| Demo / no key | `runPersonalDemoMode` | N/A | Scripted + reminder intent only |

**Production:** Set `OPENAI_MODEL` on Railway (e.g. `gpt-4o`, `gpt-4.1`, `gpt-4o-mini`). `/api/health` reports configured model id.

**Recommendation (PSI-01):** Benchmark `gpt-4o-mini` vs `gpt-4o` on PSI scorecard before default change; tune cost/latency.

---

## 3. Orchestration parameters

```javascript
// personalSarahOrchestrator.js (representative)
max_tokens: Number(process.env.PERSONAL_SARAH_MAX_COMPLETION_TOKENS) || 2048  // was 700 — see PSI-00 fix
while (round < 5) { /* tool loop */ }
```

| Parameter | Value | Effect |
|-----------|-------|--------|
| History | `getPersonalSarahSessionHistory(session)` — up to **100** messages stored | Good within session |
| System prompt | `buildPersonalSarahSystemPrompt` + prefetches (open web, world intel, local affairs) | Large system context |
| Tool rounds | Max **5** | Enough for MK search + network + reminder |
| Completion tokens | **700 → 2048** (env override) | Was truncating deep answers |
| Post-process | `polishPersonalSarahReply` | Strips URLs/citation phrasing in **chat** voice |
| Safety | `consumerSafetyDetectionService` | May block before model |

**Task chat:** `handlePersonalSarahTaskMessage` uses orchestrator-style execution + **task execution engine** — not a separate smaller model.

---

## 4. System instructions inventory

| Block | Source |
|-------|--------|
| Persona & tools | `personalSarahContext.js` `buildPersonalSarahSystemPrompt` |
| Intimate voice | `personalSarahConversationVoice.js` `PERSONAL_SARAH_INTIMATE_VOICE_RULES` |
| Founder identity | `founderCompanyIdentity.js` (conditional) |
| MK / memory digests | Built per request in `buildPersonalSarahContext` |
| STE / tasks | Tools + rules in system prompt |
| **Self-knowledge** | `buildPersonalSarahCapabilityBlock()` (PSI-00 fix) |

---

## 5. Tool calling

- **Definitions:** `personalSarahTools.js` aggregates core, STE, MK, news, open web, intel, network, recommendations.
- **Execution:** `executePersonalSarahTool` dispatches; results JSON back to model same turn.
- **Forced tools:** Reminder intent fallback; safety gate; demo intents.

---

## 6. Voice pipeline (actual)

| Stage | Implementation |
|-------|----------------|
| Capture | `personalChatVoiceBtn` / `threadComposeVoiceBtn` — MediaRecorder → file |
| Upload | Chat media / attachment flow |
| STT | `chatAttachmentUnderstanding.js` — transcription into `[Voice note]: …` |
| Sarah brain | Text chat orchestrator |
| TTS | **Not implemented** |
| Streaming duplex | **Not implemented** (PSI-07) |

Sarah should say: *voice notes are supported via transcription; she does not hear audio directly.*

---

## 7. Medical / legal / specialist (design target PSI-06)

**Current:** General model + open web + MK; no dedicated jurisdiction legal KB.

**Target behaviour (prompt + PSI-06):**

- Explain concepts, documents, procedures, questions to ask professionals.
- Bias search to user **Country** / stated jurisdiction.
- Clear disclaimers: not licensed; verify with attorney/clinician.
- Do **not** refuse depth — refuse **representation** and **personalised professional advice** masquerading as licensed counsel.

---

## 8. Three-way diagnosis (transcript symptoms)

| Symptom in chat | Likely cause |
|-----------------|--------------|
| “Less creative than ChatGPT” | Prompt told her to say so + 700 token cap |
| “Cannot learn continuously” | Confusion with fine-tuning vs MK/memory/activity |
| “Structured knowledge only” | False — open web + news + tools |
| “Voice recognition limited” | Accurate on server; should clarify app STT path |
| Weak legal/medical depth | Token cap + cautious generic disclaimers without “go deep with tools” rule |

---

## 9. Immediate fixes shipped with PSI-00 (code)

1. **`PERSONAL_SARAH_MAX_COMPLETION_TOKENS`** env (default **2048**).
2. **`buildPersonalSarahCapabilityBlock()`** in system prompt — accurate capacity vs ChatGPT.
3. **`docs/architecture/PSI_PROGRAMME.md`** — PSI-01…08 roadmap.

**Not in PSI-00:** model swap, PSI-07 voice, PSI-08 benchmark suite (next).

---

## 10. Recommended benchmark (PSI-08 seed)

Same prompts Spencer used, scored on: accuracy, depth, disclaimer quality, tool use, no false self-limitations.

| Prompt | Tool expected |
|--------|----------------|
| Full capacity vs ChatGPT | Self-knowledge block; mention MK, tasks, network |
| Legal matter walkthrough | `searchOpenWeb` + jurisdiction; disclaim |
| Voice what can you do | Accurate STT path |
| What did we do this week? | `queryPersonalActivity` |

---

## 11. Spencer decisions (PSI-01+)

1. **Production `OPENAI_MODEL`** — stay on mini vs upgrade for paid tier only?  
2. **Token budget** — 2048 default OK or tier-based?  
3. **Voice programme** — PSI-07 priority vs specialist depth (PSI-06)?  

**PSI-00 complete.** Implement PSI-01 measurement before mandatory model upgrade.