# Sarah Call — SC-03 implementation status

**Milestone:** SC-03 — Real-time infrastructure (initial slice)  
**Date:** 2026-12-07

## Shipped in repo

| Layer | Paths |
|-------|--------|
| Config | `services/sarah/call/sarahCallConfig.js` |
| Store | `services/sarah/call/sarahCallStore.js` — `personalSarah/{uid}/calls/{callId}` |
| Realtime negotiate | `services/sarah/call/sarahCallRealtimeService.js` — OpenAI `POST /v1/realtime/calls` |
| Orchestration | `services/sarah/call/sarahCallService.js`, `sarahCallInstructions.js` |
| API | `services/api/sarahCallRoutes.js` — `/api/sarah-call/*` |
| Client | `users/js/sarah-call.mjs`, `users/css/sc-call.css` |
| Tests | `test/sc-03-sarah-call.test.mjs` |

## Feature flags

- `SARAH_CALL_ENABLED` (default true)
- `SARAH_CALL_MAX_DURATION_SEC` (default 3600)
- `SARAH_CALL_REALTIME_MODEL` (default `gpt-4o-realtime-preview`)
- `OPENAI_API_KEY` required for live WebRTC

## Not yet SC-04/05

- Full Personal orchestrator tool bridge on each turn (instructions-only Realtime v1)
- Company vertical router per utterance (`companyReceptionChatService` mirror)
- Firestore production verification on multi-replica Railway
- Automated E2E WebRTC test

## Sarah Voice

PSI-07 routes and UI controls unchanged; Sarah Call uses separate module and APIs.

## Verification

```bash
node test/sc-03-sarah-call.test.mjs
```