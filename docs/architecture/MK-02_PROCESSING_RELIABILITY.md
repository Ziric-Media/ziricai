# MK-02 — Processing reliability

**Status:** v1 shipped (2026-12-03)  
**Parent:** [MK-00_MY_KNOWLEDGE_ARCHITECTURE_BASELINE.md](./MK-00_MY_KNOWLEDGE_ARCHITECTURE_BASELINE.md)  
**Principle:** Extend the verified upload path — no second upload system.

## Goal

Every uploaded document has a **durable processing job** with visible status, bounded retries, and recoverable failures (extract/chunk errors).

## v1 scope (this release)

| Item | Delivery |
|------|----------|
| Job records | `personalKnowledge/{uid}/processingJobs/{jobId}` (+ memory in tests) |
| Document `processingJobId` + `processingAttempts` on metadata | Firestore document row |
| Pipeline | Extract → Storage → chunk index (existing logic, wrapped) |
| Retry API | `POST /api/personal-knowledge/documents/:docId/retry` |
| Job status API | `GET /api/personal-knowledge/documents/:docId/processing` |
| Tests | `test/mk-02-processing-reliability.test.mjs` |

## Out of v1 (documented follow-ups)

- Async worker queue (Redis/BullMQ) when upload p95 exceeds SLA  
- OCR, spreadsheets, legacy `.doc`  
- Admin/MC processing dashboard (metadata only)

## Job state machine

```text
queued → running → succeeded
                ↘ failed (retryable if attempts < maxAttempts)
failed → running (on retry)
```

`maxAttempts`: 3 (configurable via `MK_PROCESSING_MAX_ATTEMPTS`).

## Failure recovery

1. **Retry** re-reads bytes from Firebase Storage when `storagePath` is set.  
2. **Memory/test mode** retains bytes in process until `succeeded` or job abandoned.

## Acceptance (MK-02 gate)

- Upload creates job + document row.  
- Failed extract marks `failed` with `errorMessage`; retry can succeed after fix/mocked second pass.  
- Job API returns status matching document `status`.