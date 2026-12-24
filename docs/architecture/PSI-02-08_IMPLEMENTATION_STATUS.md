# PSI-02 — PSI-08 implementation status (v1)

**Date:** 2026-12-04  
**Deploy:** after Spencer UAT on Railway + Sarah App

| Phase | v1 deliverable | Key paths |
|-------|----------------|-----------|
| **PSI-02** | History windowing, session summary, cross-chat recall block, conversation rules | `psi/conversationIntelligence.js`, orchestrator |
| **PSI-03** | `draftStructuredDocument` tool (markdown proposals, email, report, bio) | `psi/personalSarahPsiTools.js` |
| **PSI-04** | Research/citation rules in system prompt + existing open web / MK tools | `psi/specialistGuidance.js` (`PSI_RESEARCH_RULES_BLOCK`) |
| **PSI-05** | `listPersonalMemories`, `savePersonalMemory` → Understanding store | `psi/personalSarahPsiTools.js` |
| **PSI-06** | Domain detect (legal/medical/financial) + jurisdiction guidance block | `psi/specialistGuidance.js` |
| **PSI-07** | Voice config API, Whisper transcribe, OpenAI TTS speak, **Listen** on Personal chat bubbles | `psi/personalSarahVoiceService.js`, `personalSarahRoutes.js`, `users/js/app.js` |
| **PSI-08** | Extended scenarios + `scripts/psi-08-acceptance.mjs` | `psi/psi08Scorecard.js` |

## Verification

```bash
node scripts/psi-08-acceptance.mjs
node scripts/psi-08-acceptance.mjs --live   # optional OPENAI_API_KEY benchmark
```

## Not in v1 (future)

- LLM-judge scoring, CI gate on benchmark
- Rolling summary via second model call
- Duplex streaming voice / interruption (PSI-07 full target)
- Automatic memory extraction without user intent