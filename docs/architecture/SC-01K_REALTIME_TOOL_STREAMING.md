# SC-01K — Realtime tool streaming and execution reliability

**Date:** 2026-12-31  
**Deploy:** **Not authorised**

## Tranches

| Tranche | Focus | Status |
|---------|--------|--------|
| **SC-01K-A** | Provider event + client bridge hardening | **Accepted locally** |
| **SC-01K-B** | Durable idempotency verification | **Accepted locally** — memory + Firestore emulator concurrency (`npm run test:sc-01kb-firestore`) |

Detail: `SC-01K_B_IDEMPOTENCY_VERIFICATION.md`

### SC-01K-B highlights

- **Stale pending** after crash does **not** auto-reclaim → `409 SARAH_CALL_TOOL_STALE_PENDING` (no silent re-execute).
- **`memory_local_single_process`** explicitly not multi-replica durable; concurrent memory claims can double-win (test warns).
- **Firestore** path: `test/sc-01kb-tool-idempotency-firestore.test.mjs` gated on `SC01KB_FIRESTORE=1` + Admin SDK.

## SC-01K-A (summary)

- Event contract: `SC-01K_REALTIME_TOOL_EVENT_CONTRACT.md`
- Client: `sarah-call-realtime-tool-events.mjs`, `sarah-call-realtime-tools.mjs`
- `SARAH_CALL_REALTIME_PROVIDER_TOOLS` default **false**

## Tests (regression)

```bash
node test/sc-01kb-tool-idempotency-memory.test.mjs
node test/sc-01kb-tool-idempotency-firestore.test.mjs   # skip or pass with SC01KB_FIRESTORE=1
node test/sc-01ka-realtime-tool-events.test.mjs
node test/sc-01k-tool-idempotency.test.mjs
node test/sc-01k-company-vertical-routing.test.mjs
node test/sc-01j-tool-orchestrator.test.mjs
node test/sc-01i-tool-gateway.test.mjs
node test/sc-01i-company-call-access.test.mjs
node test/sc-01i-realtime-teardown.test.mjs
node test/sc-01g-sarah-call-usage.test.mjs
node test/sc-01g1-sarah-call-realtime-usage.test.mjs
node test/sc-03-sarah-call.test.mjs
node test/personal-sarah-voice-routes.test.mjs
node test/sarah-call-sync-manifest.test.mjs
```

## Remaining before SC-01K complete

- Live WebRTC tool-event verification (SC-01K-A qualification).
- Live Railway multi-replica idempotency (distinct from emulator).
- Controlled UAT — not declared production-ready.
- Manifest audit: `SC-01K_MANIFEST_DIFF_AUDIT.md` (read-only; deploy not authorised).