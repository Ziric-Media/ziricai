# SC-01J — Realtime tool orchestration (HTTP sideband)

**Date:** 2026-12-31  
**Status:** **Accepted — complete locally** (HTTP sideband orchestrator + tests)  
**Programme distinction:** Bridge implemented; **native OpenAI Realtime tool streaming** is SC-01K (not in SC-01J scope).  
**Deploy:** **Not authorised**

## Goal

Connect the Sarah Call tool gateway to the existing Personal Sarah and Company Sarah (public reception) orchestration paths, with explicit allowlists, permission parity, idempotency, and audit attribution — without enabling consequential or approval-gated tools on voice calls.

## What was delivered

| Area | Implementation |
|------|----------------|
| Policy | `services/sarah/call/sarahCallToolPolicy.js` — scoped allowlists |
| Gateway | `services/sarah/call/sarahCallToolGateway.js` — auth + active-call check → orchestrator |
| Orchestrator | `services/sarah/call/sarahCallToolOrchestrator.js` |
| Idempotency | `services/sarah/call/sarahCallToolIdempotency.js` — per `callId` + client `idempotencyKey` |
| Audit | `sarah_call.tool_ok` / `tool_denied` / `tool_failed` via `auditLog` |
| Call row | `toolExecutionLog` on call record (`sarahCallStore`) |
| Route | `POST /api/sarah-call/sessions/:callId/tools/invoke` — passes `req.consumerAuth.profile` |

### Personal Sarah allowlist (read-biased)

`listKnowledgeSections`, `readKnowledgeSection`, `searchMyKnowledge`, `listKnowledgeDocuments`, `readKnowledgeDocument`, `fetchSarahNewsHeadlines`, `recallWorldContext`, `summarizeCompanyConversation`

### Company Sarah allowlist

`platformHelp`, `searchCompanyKnowledge` — `companyId` in args is pinned to the call; mismatch → `403 COMPANY_CALL_FORBIDDEN`.

Company path re-runs `assertConsumerAuthorizedForCompanySarahCall`, builds reception context, and uses `executeTool` with `SARAH_PERSONA.PUBLIC_RECEPTION` (same restriction set as landing/public chat).

### Deliberately excluded

- Tools requiring approval flows, writes, bookings, reminders, portal staff actions  
- OpenAI Realtime session `tools` array (still omitted in `sarahCallRealtimeService.js`)  
- Client auto-invoke from provider tool-call events (future: wire `users/js/sarah-call.mjs` when session exposes tools)

Unsupported tools → `403 SARAH_CALL_TOOL_FORBIDDEN` (not silent allow). Orchestrator failures → structured `SARAH_CALL_TOOL_FAILED` with audit.

## Idempotency

Client may send `idempotencyKey` or `requestId`. Repeated invoke with the same key during the same call returns cached result with `duplicate: true`. Cache is in-process (per API instance); multi-replica duplicate execution remains an acceptance-register item unless keys are backed by durable store later.

## Tests

```bash
node test/sc-01j-tool-orchestrator.test.mjs
node test/sc-01i-tool-gateway.test.mjs
node test/sc-03-sarah-call.test.mjs
node test/sc-01g-sarah-call-usage.test.mjs
node test/sc-01g1-sarah-call-realtime-usage.test.mjs
node test/sc-01i-company-call-access.test.mjs
node test/sc-01i-realtime-teardown.test.mjs
node test/personal-sarah-voice-routes.test.mjs
```

## Programme baseline (post SC-01J)

| Milestone | Status |
|-----------|--------|
| SC-01G / G.1 | Complete locally |
| SC-01H | Complete (audit) |
| SC-01I | Complete locally (auth, teardown, manifests) |
| SC-01J | Complete locally (HTTP tool bridge) |
| Production deployment | Not authorised |
| SC-01 acceptance | Pending UAT + register items |

## Open acceptance register (unchanged)

- Personal + Company live duplex UAT  
- Production `response.done` → `/end` → `provider_reported` usage  
- Audio duration vs token billing on Realtime  
- Multi-replica stale session + hangup behaviour  
- Optional: durable tool idempotency across replicas  
- Portal staff Company Call (out of consumer SC-01 scope)