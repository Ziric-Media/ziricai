# SEED-00 — Status seed accounts (read-only audit)

**Programme:** Sarah Seed Community / Status starter content  
**Date:** 2026-12-13  
**Authority:** Spencer (product), Astra (programme)  
**Status:** Complete — no code changes in this milestone

**Baseline for:** [SEED-01_TECHNICAL_SPEC_STATUS_SEED_ACCOUNTS.md](./SEED-01_TECHNICAL_SPEC_STATUS_SEED_ACCOUNTS.md)

---

## Decision confirmed (Option A)

Ten **real** Sarah consumer accounts (Firebase Auth + `userProfiles`), each with its own profile and Status history. Mission Control administrators manage and publish **through server-side governance APIs**, not shared consumer passwords or fake sessions.

---

## What exists today

| Area | Maturity | Key paths |
|------|----------|-----------|
| Consumer registration | Production-shaped | `users/js/live-bridge.mjs`, `POST /api/users/bootstrap`, `userProfiles/{uid}` |
| Avatar / cover | Live | `profilePhotoService`, `users/{uid}.photoURL` / `coverURL` |
| @handle, bio, headline | SN-02 | `networkPersonProfiles/{uid}`, `/api/network/v1/me/handle` |
| Consumer Status posts | Live | `networkConsumerStatusPosts`, `POST /api/network/v1/consumer-status-posts` |
| Merged feed | Live | `GET /api/network/v1/status-feed` |
| Mission Control consumers | Read + safety | `mc-platform-users.js`, `/api/platform/governance/consumers` |
| Company post scheduling | Live (tenant) | `networkStatusPostService` — `scheduled` → promote on read |

---

## Critical gaps (drives SEED-01)

1. **No publish-on-behalf** — `authorUid` must equal consumer JWT; no MC route.
2. **No seed registry** — no flag or collection for “editorial starter account”.
3. **No MC Content Studio** — no module in `moduleRegistry.js`.
4. **Consumer posts** — publish-only; no `draft` / `scheduled` on consumer collection.
5. **Audit** — consumer post audit logs account uid only; no `operatorUid`.
6. **`status_publish` restriction** — set by safety; **not enforced** in `createConsumerStatusPost`.
7. **Delegations** — `profile_delegate` documented but **not wired** to Status.
8. **Feed padding** — PWA mock/showcase still fills sparse timelines (`users/js/app.js`).
9. **Dashboard metrics** — consumer post counts under-count vs `networkConsumerStatusPosts`.

---

## Reuse (implementation candidates)

**Server:** `consumerProfileService.patchConsumerProfileFields`, `networkPersonProfileService`, `networkConsumerStatusPostService`, `networkStatusPostService` (scheduling pattern), `platformGovernanceRoutes`, `platformAdminAuditService`, `platformRbac.js`, `chatMediaService`.

**Client:** `mc-platform-users.js` (flyout), `platformGovernanceClient.js`.

**Ops pattern:** `scripts/provision-portal-4b-disposable-acceptance-actor.mjs` (Firebase Admin `createUser`).

**Tests to extend:** `test/snet-presence.test.mjs`, `test/mc-consumer-safety.test.mjs`.

---

## Risks called out in SEED-00

- Sharing seed passwords across operators (reject; use governance publish API).
- Impersonation without audit trail (reject; require `operatorUid` on MC publishes).
- Identity split across `userProfiles`, `users`, `networkPersonProfiles` (provisioning must be atomic/idempotent).

---

## Programme sequence

| Milestone | Deliverable |
|-----------|-------------|
| SEED-00 | This audit |
| SEED-01 | Technical specification (approved Spencer 2026-12-13) |
| SEED-02 | MC module + APIs + scheduler |
| SEED-03 | Provision 10 profiles + 50 posts |