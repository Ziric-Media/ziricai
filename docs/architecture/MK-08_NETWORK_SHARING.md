# MK-08 — Network sharing (consent-based)

**Status:** v1 shipped  
**Depends on:** SNET consent grants (`my_knowledge_share`), MK-03 retrieval

## Behaviour

1. Consumer creates a **knowledge share** for a listed `companyId`, selecting `sectionKeys` and/or `docIds` (only `sarahMayUse` + ready/indexed).
2. Server creates consent grant scope `my_knowledge_share` with disclosed field refs (`mk_section:…`, `mk_doc:…`) — **metadata only** for audit/MC.
3. `askCompanySarahOnNetwork` attaches a scoped excerpt block when an active share + valid consent exists for that company.
4. No share → Company Sarah receives **only** the user question (unchanged).

## API (consumer)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/personal-knowledge/shares/catalog` | Shareable sections + documents |
| GET | `/api/personal-knowledge/shares` | Active/revoked shares |
| POST | `/api/personal-knowledge/shares` | Create share `{ companyId, sectionKeys?, docIds?, ttlHours?, label? }` |
| POST | `/api/personal-knowledge/shares/:shareId/revoke` | Revoke share + consent |

## Storage

`personalKnowledge/{uid}/shares/{shareId}`

## Test

`node test/mk-08-network-sharing.test.mjs`

## Sarah App UI

**My Knowledge → Share with Sarah Network**

- **New share** — Discover org search, pick sections/documents (catalog = `sarahMayUse` + ready), TTL, optional label
- Active shares list with **Revoke**
- Wired via `users/js/app.js` + `live-bridge.mjs` (`createPersonalKnowledgeShare`, etc.)

## Spencer manual check

1. **My Knowledge → New share** (or note a Discover `companyId` and use API).
2. Select one section + one indexed document; create share.
3. Ask Personal Sarah: *"Ask Educare about admissions"* (or use Discover chat).
4. Company thread should include the consented excerpt block (visible to you in Chats).
5. **Revoke** in My Knowledge — repeat; block must not appear.

## Not in v1
- Company Sarah autonomous fetch of user corpus without share grant
- Cross-user leakage (covered in MK-09; shares are uid-scoped)