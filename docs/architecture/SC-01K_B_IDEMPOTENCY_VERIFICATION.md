# SC-01K-B — Durable tool idempotency verification

**Date:** 2026-12-31  
**Status:** **Partially complete locally** — memory-path cases proven; **Firestore transaction concurrency not proven in Cursor agent environment** (no Admin creds / Firebase CLI).

## Firestore transaction behaviour (code audit)

| Step | Implementation |
|------|----------------|
| Availability | `adminFirestoreTransactionsAvailable()` → true only when `STORAGE_BACKEND≠memory` and Firebase Admin SDK initialised (`services/database/firestoreClient.js`) |
| Claim | `runAdminFirestoreTransaction` → read call doc → if `done` return cached result; if fresh `pending` → `inFlight`; if **stale** `pending` → `SARAH_CALL_TOOL_STALE_PENDING` (no silent reclaim); else write `pending` |
| Finalise | Transaction writes `status: "done"` + `result` |
| Retries | Delegated to Firebase `admin.runTransaction` (automatic conflict retry on concurrent writers) |

## Exactly-once execution — honesty

**Atomic claim/finalise does not guarantee exactly-once external tool execution.**

| Window | Behaviour |
|--------|-----------|
| After claim, before finalise | Other replicas: `409 SARAH_CALL_TOOL_IN_FLIGHT` |
| Process crash after claim | Pending remains; after `PENDING_STALE_MS` (120s default) new claims get `409 SARAH_CALL_TOOL_STALE_PENDING` — **no automatic re-execution** |
| Recovery policy | Operator or client must use a **new idempotency key** after investigating stale pending, or manually patch call row — conservative by design |

In-process L1 (`resultsByCall`) is an optimisation only; not relied on for cross-replica safety.

## Persistence modes

| Label | Multi-replica safe? |
|-------|---------------------|
| `firestore_admin_transaction` | **Intended yes** (claim serialisation); external tool still at-most-once with crash caveat above |
| `memory_local_single_process` | **No** — concurrent claims in one process can both win (test warns) |

## Tests

### Always run (memory — local semantics only)

```bash
node test/sc-01kb-tool-idempotency-memory.test.mjs
node test/sc-01k-tool-idempotency.test.mjs
```

Covers: first claim, duplicate after finalise, in-flight 409, stale pending, failed finalise replay, per-call scope isolation, call ended → `CALL_NOT_ACTIVE`, memory race warning.

### Firestore path (required for full SC-01K-B acceptance)

```bash
# Spencer environment — Firestore emulator + Admin (see firestoreAdmin.js ZIRICAI_FIREBASE_EMULATOR)
set SC01KB_FIRESTORE=1
set ZIRICAI_FIREBASE_EMULATOR=1
set FIREBASE_PROJECT_ID=demo-sc01kb
set FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
set FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
set STORAGE_BACKEND=firestore
node test/sc-01kb-tool-idempotency-firestore.test.mjs
```

Proves: single concurrent winner across 12 parallel claims; in-flight duplicate; post-finalise duplicate.

### Firestore emulator run (2026-12-31)

```
npm run test:sc-01kb-firestore
# or: node scripts/run-sc-01kb-firestore-emulator.mjs
```

Confirmed before run: `demo-sc01kb` project, `127.0.0.1:8080` emulator host, `STORAGE_BACKEND=firestore`, `ZIRICAI_FIREBASE_EMULATOR=1`, production credential env vars cleared.

**Result:** `sc-01kb-tool-idempotency-firestore.test.mjs OK (firestore_admin_transaction)` — 12 parallel claims → exactly **1** `claimed`, remainder `inFlight`; sequential duplicate + post-finalise duplicate passed.

Requires local `firebase-tools` devDependency; runner copies `templates/` → `lib/templates/` when needed (Windows/npm layout quirk).

## SC-01K-B acceptance recommendation

| Criterion | Result |
|-----------|--------|
| Memory fallback classified local-only | **Pass** |
| Claim/finalise / in-flight / stale policy documented and tested (memory) | **Pass** |
| Firestore concurrent claim proof | **Pass on local emulator** (Admin transactions) |
| Duplicate external tool execution prevented | **Claim layer proven**; crash window policy documented (stale pending, no silent re-execute) |
| Live Railway multi-replica | **Not verified** (emulator ≠ production topology) |

**Verdict:** **SC-01K-B accepted locally** for idempotency claim semantics on Firestore transactions. **SC-01K** still open on live WebRTC tool events (K-A qualification) before programme UAT. **Not production-ready.**