# SEED-01 — Technical specification: Status seed accounts

**Programme:** Sarah Seed Community Programme  
**Product decision:** Option A — real consumer accounts, MC-managed  
**Author:** Cursor (implementation agent) for Astra / Spencer review  
**Date:** 2026-12-13  
**Status:** **Approved for implementation** (Spencer authorises SEED-01, 2026-12-13)  
**Inputs:** [SEED-00 audit](./SEED-00_AUDIT_STATUS_SEED_ACCOUNTS.md), SN-01/02 network architecture, existing Status consumer pipeline

**Next milestone:** SEED-03 (content launch). **SEED-02 implemented** in repo (2026-12-13): governance APIs, seed registry, MC module 2a, scheduler endpoint, consumer post extensions.

---

## 1. Goals and non-goals

### 1.1 Goals

- Provision and operate **10 fictional starter personas** as genuine Sarah consumers.
- Let authorised MC operators **create profiles, upload media, compose posts, publish or schedule** without logging into Sarah PWA as each user.
- Posts appear in the **existing** public Status timeline (`networkConsumerStatusPosts` + merged feed).
- **Transparent labelling** — users can tell ZiricAI-managed editorial/demo accounts from organic members.
- **Audit trail** — every MC action attributable to an operator uid (or platform API key id).
- Support **SEED-03** bulk launch: idempotent script + JSON content library (~50 posts).

### 1.2 Non-goals (SEED-01 / initial SEED-02 scope)

- Replacing or redesigning Sarah App Status UI.
- A second parallel “editorial user” type that bypasses consumer stores.
- Consumer-delegate posting from Sarah App (`profile_delegate` → Status) — **deferred** (SN-03); MC governance path is v1.
- Paid / sponsored post products — **labelling hooks only**; billing in a later programme.
- Automated AI content generation — out of scope; operators (or scripted JSON) supply copy.

---

## 2. Product rules (normative)

| Rule | Requirement |
|------|-------------|
| R1 | Each seed account has a **unique Firebase uid** and completed consumer onboarding. |
| R2 | Fictional personas — **no impersonation** of real brands or public figures. |
| R3 | MC publish sets `authorUid` to the **seed account**, not the operator. |
| R4 | Every MC publish records **`operatorUid`** (or `platform_api_key`) and `publishSource: mission_control`. |
| R5 | **Paused** seed accounts cannot receive new publishes (MC or consumer app). |
| R6 | Existing consumer self-serve publish remains available for seed uids **only if** programme policy allows; default SEED-03: **disable consumer app posting** for seeds via `platformSafety.restrictions` includes `status_publish` after initial launch, or documented operator-only policy. |
| R7 | Sponsored posts (future) must carry visible **`sponsored` / `paidPartnership`** UI — data field reserved in §4. |
| R8 | Feed must not be **only** mock/showcase when seed programme is live — product toggle in SEED-03 (see §8). |

---

## 3. Architecture overview

```mermaid
flowchart LR
  subgraph MC [Mission Control]
    UI[Status Seed Accounts module]
    Studio[Content Studio]
  end
  subgraph API [Railway API]
    Gov["/api/platform/governance/status-seeds/*"]
    Cons[Consumer Status API - unchanged for organic users]
    Sched[Scheduler / promote due posts]
  end
  subgraph Data [Firestore]
    Reg[statusSeedAccounts]
    UP[userProfiles]
    NP[networkPersonProfiles]
    U[users - media]
    CSP[networkConsumerStatusPosts]
    Audit[platformAdminAudit]
  end
  subgraph PWA [Sarah App]
    Feed[Status timeline]
  end
  UI --> Gov
  Studio --> Gov
  Gov --> Reg
  Gov --> UP
  Gov --> NP
  Gov --> U
  Gov --> CSP
  Gov --> Audit
  Sched --> CSP
  Feed --> Cons
  Cons --> CSP
```

**Principle:** Governance layer **calls the same post normalisation and feed merge** as consumer paths; it adds permission checks, operator metadata, draft/schedule states, and seed registry semantics.

---

## 4. Data model

### 4.1 New collection: `statusSeedAccounts`

**Purpose:** MC index and programme metadata; **not** a substitute for `userProfiles`.

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `uid` | string | yes | Document id = Firebase uid |
| `programmeId` | string | yes | e.g. `status_starter_v1` |
| `slug` | string | yes | Unique within programme; used in scripts (`businessspotlight`) |
| `displayName` | string | yes | Public display name |
| `category` | string | yes | `business`, `creator`, `technology`, `organisation`, `community`, `travel`, `wellness`, `entertainment`, `environment` |
| `personaSummary` | string | no | Internal MC notes |
| `state` | enum | yes | `active` \| `paused` \| `archived` |
| `editorialDisclosure` | object | yes | See §4.4 |
| `provisioning` | object | no | `createdAt`, `createdByOperatorUid`, `provisionVersion` |
| `updatedAt` | ISO | yes | |
| `schemaVersion` | number | yes | Start at `1` |

**Indexes:** `programmeId` + `state`; unique `programmeId` + `slug` (enforced in service).

**Constants:** add to `services/database/schema.js` under `PLATFORM_GOVERNANCE` or new `STATUS_SEED` block:

```text
STATUS_SEED_ACCOUNTS: "statusSeedAccounts"
```

### 4.2 `userProfiles/{uid}` extensions (via `patchConsumerProfileFields` only)

| Field | Type | Notes |
|-------|------|-------|
| `editorialSeed` | object | Present only for seed accounts |
| `editorialSeed.programmeId` | string | Mirrors registry |
| `editorialSeed.slug` | string | |
| `editorialSeed.category` | string | Denormalised for public API |
| `editorialSeed.isEditorialAccount` | boolean | Always `true` when set |
| `editorialSeed.publicLabel` | string | e.g. `Starter community profile` |

**Public API:** extend `getPublicConsumerProfile` to include **non-sensitive** disclosure:

```json
"editorialDisclosure": {
  "isEditorialAccount": true,
  "label": "Starter community profile"
}
```

Sarah App UI (SEED-02 follow-up or SEED-03): show subtle badge on profile and feed cards when `isEditorialAccount`.

### 4.3 Unchanged identity stores (still required per account)

| Store | Setup |
|-------|--------|
| Firebase Auth | Email per seed (`{slug}@seed.ziricai.com` or similar); password stored in operator secret manager **only for break-glass**, not daily ops |
| `userProfiles/{uid}` | Full onboarding fields (`onboardingCompletedAt`, city, country, etc.) |
| `users/{uid}` | `photoURL`, `coverURL` |
| `networkPersonProfiles/{uid}` | `headline`, `bio`, visibility |
| `networkRefs/handle__*` | Claimed @handle |

### 4.4 Editorial disclosure object (normative)

```json
{
  "isEditorialAccount": true,
  "label": "Starter community profile",
  "managedBy": "ZiricAI"
}
```

Do **not** use `platformVerified` for this purpose.

### 4.5 `networkConsumerStatusPosts` extensions

Backward compatible: existing fields unchanged; new optional fields:

| Field | Type | When set |
|-------|------|----------|
| `status` | enum | `draft` \| `scheduled` \| `published` \| `deleted` (today consumer only uses `published` \| `deleted`) |
| `scheduledAt` | ISO \| null | `scheduled` |
| `publishedAt` | ISO | `published` |
| `publishSource` | enum | `consumer_app` (default) \| `mission_control` |
| `operatorUid` | string \| null | MC actor when `publishSource === mission_control` |
| `editorialDisclosure` | object \| null | Copy of account disclosure for feed rendering |
| `contentKind` | enum | `post` \| `question` \| `announcement` (optional; for analytics / filters) |
| `sponsored` | object \| null | Future: `{ "label": "Sponsored", "campaignId": null }` |

**Feed inclusion rules:**

- `published` with `publishedAt <= now` → included in public merge (unchanged merge entry point).
- `draft`, `scheduled` (future), `deleted` → excluded from public feed.
- Promote scheduled → reuse **company** pattern from `networkStatusPostService.promoteDueScheduledPosts` (new consumer variant).

### 4.6 Audit

**Platform admin audit** (`platformAdminAudit`) — actions (non-exhaustive):

| action | targetType | targetId |
|--------|------------|----------|
| `status_seed.provision` | `statusSeedAccount` | uid |
| `status_seed.update` | `statusSeedAccount` | uid |
| `status_seed.pause` / `status_seed.activate` | `statusSeedAccount` | uid |
| `status_seed.profile_patch` | `consumer` | uid |
| `status_seed.handle_claim` | `consumer` | uid |
| `status_seed.media_upload` | `consumer` | uid |
| `status_seed.post_create` | `consumerStatusPost` | postId |
| `status_seed.post_publish` | `consumerStatusPost` | postId |
| `status_seed.post_schedule` | `consumerStatusPost` | postId |
| `status_seed.post_delete` | `consumerStatusPost` | postId |

**Consumer audit log** (`auditLog` — existing): extend meta for MC publishes with `operatorUid`, `seedUid`.

---

## 5. Permissions and RBAC

### 5.1 New permissions (`platformRbac.js`)

| Permission | Capability |
|------------|------------|
| `platform.status_seeds.read` | List seed accounts, read posts/drafts |
| `platform.status_seeds.manage` | Provision, patch profiles, pause/activate, claim handle, media |
| `platform.status_seeds.publish` | Create/update/delete posts, publish, schedule |

Super Admin and `PLATFORM_API_KEY` retain full access.

### 5.2 Recommended role

**`status_editorial_admin`** — permissions: `status_seeds.read`, `status_seeds.manage`, `status_seeds.publish`, `audit.read`.

Optional: `communications_admin` gains `status_seeds.publish` only (manage stays with super/editorial role).

### 5.3 Enforcement

- All routes under `mountPlatformGovernanceRoutes` (or dedicated `statusSeedRoutes.js` mounted with same auth).
- **`requirePlatformPermission`** per route.
- **Paused seed:** any write targeting `uid` → `403 SEED_ACCOUNT_PAUSED`.
- **Consumer self-publish:** `createConsumerStatusPost` must check:
  1. `platformSafety.restrictions` includes `status_publish` → `403` (fix SEED-00 gap).
  2. Optional: if `editorialSeed.isEditorialAccount` and env `STATUS_SEED_CONSUMER_POSTING_DISABLED=true` → `403` (SEED-03 default for seeds).

**No** consumer JWT impersonation. Operators never receive a consumer token for the seed uid.

---

## 6. API specification

**Base path:** `/api/platform/governance/status-seeds`  
**Auth:** `requirePlatformAccess()` + permission per §5.  
**Response envelope:** `{ ok: true, data: ... }` / `{ error, code }` (match existing governance).

### 6.1 Accounts

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| GET | `/` | read | List by `programmeId`, `state`; pagination |
| GET | `/:uid` | read | Registry + joined profile summary |
| POST | `/provision` | manage | Create Auth user + bootstrap + registry row (idempotent by `programmeId`+`slug`) |
| PATCH | `/:uid` | manage | Update registry `state`, category, notes |
| POST | `/:uid/pause` | manage | `state=paused` + optional `status_publish` restriction |
| POST | `/:uid/activate` | manage | `state=active` |
| PATCH | `/:uid/profile` | manage | Patch `userProfiles` + person profile fields (whitelist) |
| PUT | `/:uid/handle` | manage | Claim handle server-side (`claimPersonNetworkHandle` logic) |
| POST | `/:uid/avatar` | manage | Multipart upload → `profilePhotoService` for target uid |
| POST | `/:uid/cover` | manage | Multipart upload → cover for target uid |

**Provision body (example):**

```json
{
  "programmeId": "status_starter_v1",
  "slug": "businessspotlight",
  "email": "businessspotlight@seed.ziricai.com",
  "displayName": "Business Spotlight",
  "category": "business",
  "handle": "businessspotlight",
  "profile": {
    "firstName": "Business",
    "lastName": "Spotlight",
    "city": "Johannesburg",
    "country": "South Africa",
    "countryCode": "ZA",
    "phone": "+27000000001"
  },
  "networkPerson": {
    "headline": "Ideas for entrepreneurs",
    "bio": "Fictional starter profile — tips, opportunities and small-business stories."
  },
  "editorialDisclosure": {
    "label": "Starter community profile"
  }
}
```

**Idempotency:** if `slug` exists, return existing uid unless `force: false` (default). Script uses `PUT` semantics via `provision` with same slug.

### 6.2 Media (Status post images)

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | `/:uid/status-media/init` | manage | Start chat-media upload session **for seed uid** |
| POST | `/:uid/status-media/complete` | manage | Complete upload; return `contentUrl` valid for `assertMediaUrl` |

Reuse `chatMediaService` with **governance actor** and `ownerUid = seed uid` (new trusted entry point; mirror consumer flow, no consumer JWT).

### 6.3 Posts (Content Studio backend)

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| GET | `/:uid/posts` | read | List all statuses including draft/scheduled |
| POST | `/:uid/posts` | publish | Create; body `publish: now \| schedule \| draft` |
| PATCH | `/:uid/posts/:postId` | publish | Edit draft/scheduled |
| POST | `/:uid/posts/:postId/publish` | publish | Promote draft/scheduled → published |
| DELETE | `/:uid/posts/:postId` | publish | Soft delete (`status=deleted`) |

**Create body:**

```json
{
  "body": "What’s one skill every young entrepreneur should learn this year?",
  "imageUrl": "/api/chat/media/.../content",
  "contentKind": "question",
  "scheduledAt": "2026-12-20T09:00:00.000Z",
  "publish": "schedule"
}
```

**Implementation:** new service `statusSeedPublishService.js` wrapping `networkConsumerStatusPostService` primitives (extract shared `putConsumerPostDoc`).

### 6.4 Programme overview (MC dashboard cards)

| Method | Path | Permission |
|--------|------|------------|
| GET | `/programmes/:programmeId/overview` | read |

Returns: profile counts by state, post counts by status, next scheduled slots.

### 6.5 Scheduler (no admin logged in)

**Option A (recommended v1):** Railway cron or existing job runner invokes internal endpoint:

`POST /api/platform/governance/status-seeds/jobs/promote-scheduled`  
Auth: `PLATFORM_API_KEY` only.

Calls `promoteDueConsumerScheduledPosts()` — same semantics as company posts (batch limit 200).

**Option B:** Promote on every `listMergedPublicStatusFeed` read — acceptable fallback but adds latency; use if cron not ready.

---

## 7. Mission Control UI (SEED-02)

### 7.1 Module registration

- **Key:** `mcStatusSeedAccounts`
- **Label:** `Status Seed Accounts`
- **Registry:** `admin/js/admin/core/moduleRegistry.js` (+ `js/admin` mirror)
- **Router:** `admin/js/admin/router.js`
- **Nav placement:** Under Sarah App / Platform group, near **Sarah Users**

### 7.2 Screens (phased)

| Phase | Screen | Functions |
|-------|--------|-----------|
| 2a | Starter community list | 10 cards, state badges, filter programme |
| 2a | Account detail flyout | Profile summary, link to Sarah public profile, pause/activate |
| 2a | Content Studio | Select account, compose, attach image, publish now |
| 2b | Calendar | Scheduled posts by day |
| 2b | Drafts queue | Edit / schedule / publish |
| 2c | Analytics | Reactions/comments per seed post (read from existing collections) |

**Client:** `admin/js/admin/services/statusSeedClient.js` (parallel under `js/admin`).

Wire **Sarah Users** flyout: if `editorialSeed.isEditorialAccount`, show link “Open in Status Seed Accounts”.

---

## 8. Sarah App consumer changes (minimal)

| Change | Milestone | Description |
|--------|-----------|-------------|
| Editorial badge | SEED-03 | Feed card + profile when `editorialDisclosure.isEditorialAccount` |
| Reduce mock padding | SEED-03 | When live feed has ≥ N consumer posts, skip `statusFeedShowcasePosts` (configurable threshold) |
| Discover from Status | Future | Already partially supported via author profile navigation — verify for seed uids |

No change to compose flow for organic users in SEED-02.

---

## 9. SEED-03 content launch

### 9.1 Content library artefact

**File:** `docs/content/STATUS_STARTER_V1_SEED_LIBRARY.json` (to be created in SEED-03, not SEED-01)

Structure:

```json
{
  "programmeId": "status_starter_v1",
  "accounts": [
    {
      "slug": "businessspotlight",
      "posts": [
        { "publish": "schedule", "scheduledAt": "...", "body": "...", "contentKind": "announcement", "imageAsset": "assets/seeds/businessspotlight/01.jpg" }
      ]
    }
  ]
}
```

### 9.2 Provisioning script

**File:** `scripts/provision-status-starter-v1.mjs`

- Requires Firebase Admin + `PLATFORM_API_KEY` or superadmin token.
- Steps: provision accounts → upload assets → create posts via governance API.
- **Idempotent** — safe to re-run (skip existing slug/post fingerprints).

### 9.3 Rollout schedule

- Stagger `scheduledAt` over 2–4 weeks so the feed grows naturally (product choice).
- Initial deploy: at least **3 posts live** before marketing push; target **50** over programme window.

### 9.4 Starter persona roster (v1)

| slug | displayName | category |
|------|-------------|----------|
| businessspotlight | Business Spotlight | business |
| thedailybuzz | The Daily Buzz | creator |
| techafrica | Tech Africa | technology |
| educationconnect | Education Connect | organisation |
| communitymatters | Community Matters | community |
| exploreafrica | Explore Africa | travel |
| wellnessliving | Wellness Living | wellness |
| entertainmentcentral | Entertainment Central | entertainment |
| growthmindset | The Growth Mindset | creator |
| greenfutureafrica | Green Future Africa | organisation |

Copy and images: **STATUS-01** content strategy (companion doc / spreadsheet); 5 posts each, mix per Spencer’s table (30 image / 10 text / 10 question).

---

## 10. SEED-02 implementation plan (ordered)

| Step | Work |
|------|------|
| 1 | Schema constants + `statusSeedAccounts` service |
| 2 | RBAC permissions + `status_editorial_admin` role |
| 3 | `statusSeedProvisionService` (Auth + bootstrap + person profile + handle) |
| 4 | Governance routes + tests (`test/status-seed-governance.test.mjs`) |
| 5 | Extend consumer post service: draft/schedule, promote job, `operatorUid` |
| 6 | Enforce `status_publish` on consumer create |
| 7 | Chat media governance upload for seed uid |
| 8 | MC module 2a (list + studio + publish now) |
| 9 | Scheduler endpoint + Railway cron |
| 10 | MC 2b calendar + public disclosure in API |
| 11 | `provision-status-starter-v1.mjs` + SEED-03 content |

**Definition of done (SEED-02):** Spencer can provision one test seed from MC, publish a post with image, see it on production Sarah Status feed, pause account and confirm publish blocked, see audit row in Platform Audit.

---

## 11. Security and compliance

- Seed emails on a dedicated domain (`@seed.ziricai.com`); no real person PII.
- Operator access via MC Firebase superadmin or scoped role — no shared seed passwords in daily workflow.
- POPIA: starter accounts are synthetic; document in privacy FAQ that starter profiles are ZiricAI-managed.
- Rate limits on provision endpoint (max 20 accounts / programme / day).

---

## 12. Testing strategy

| Layer | Coverage |
|-------|----------|
| Unit | Provision idempotency, pause enforcement, schedule promotion |
| API | Permission matrix (read vs publish), invalid media URL rejected |
| Integration | Post appears in `listMergedPublicStatusFeed` with `publishSource` |
| Manual | Spencer MC UAT checklist (§10 DoD) |

---

## 13. Open questions for Astra / Spencer (defaults in brackets)

1. **Seed email domain** — [`@seed.ziricai.com`]  
2. **Block consumer-app posting for seeds after launch?** — [yes via restriction flag]  
3. **Show editorial badge to all users or only when disclosure flag on?** — [always when `isEditorialAccount`]  
4. **Cron host** — [Railway scheduled job hitting promote endpoint]  
5. **When to disable mock showcase in feed** — [when `liveStatusPosts.length >= 15` from real API]

Reply with overrides; implementation uses bracketed defaults if silent.

---

## 14. References

- `services/network/networkConsumerStatusPostService.js`
- `services/network/networkStatusPostService.js` (scheduling)
- `services/api/platformGovernanceRoutes.js`
- `services/auth/platformRbac.js`
- `services/users/consumerProfileService.js` — `patchConsumerProfileFields`
- `docs/architecture/SN-02_ARCHITECTURE_DELTA.md` (delegation deferred)
- `docs/architecture/SN_PROGRAMME_CHARTER_2026-12.md`

---

## Approval record

| Role | Decision | Date |
|------|----------|------|
| Spencer | Authorises SEED-01 | 2026-12-13 |
| Astra | Pending review | — |
| SEED-02 implementation | Blocked until Astra review **if** programme requires; Spencer authorisation enables Cursor to start SEED-02 on request | — |