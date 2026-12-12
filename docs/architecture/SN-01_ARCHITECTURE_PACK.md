# SN-01 — Sarah Network architecture pack

**Programme:** SARAH NETWORK  
**Phase:** SN-01 (architecture and documentation **only**)  
**Baseline:** [SN_PROGRAMME_CHARTER_2026-12.md](./SN_PROGRAMME_CHARTER_2026-12.md)  
**Prior delivery:** [SNET_PROGRAMME_MILESTONES.md](./SNET_PROGRAMME_MILESTONES.md), [SNET_00_FOUNDATION_ARCHITECTURE_AUDIT.md](./SNET_00_FOUNDATION_ARCHITECTURE_AUDIT.md)  
**Audience:** Astra (tech director review) · Spencer (product sign-off) · Cursor (implementation sequencing after SN-01)  
**Date:** 2026-12-12  

**Restrictions observed for SN-01 drafting:** No code, migrations, API changes, Status changes, MC refactoring, commits, pushes, or deployments during pack preparation. Status is documented as a **protected capability**.

**Pack status:** **Approved (product)** — Spencer Gore, 2026-12-12. SN-02+ implementation may proceed per §J with §H gates.

---

## How to read this pack

| ID | Section | File anchor |
|----|---------|-------------|
| SN-01A | Platform architecture | §A below |
| SN-01B | Identity architecture | §B |
| SN-01C | Data architecture | §C |
| SN-01D | Permissions architecture | §D |
| SN-01E | Network Administration | §E |
| SN-01F | API architecture | §F |
| SN-01G | Intelligence architecture | §G |
| SN-01H | Status protection | §H |
| SN-01I | Security and governance | §I |
| SN-01J | Migration and delivery plan | §J |

Supporting references: [SARAH_NETWORK_PROTOCOL.md](./SARAH_NETWORK_PROTOCOL.md), [SARAH_APP_STATUS_DISCOVER_ARCHITECTURE.md](./SARAH_APP_STATUS_DISCOVER_ARCHITECTURE.md), [SARAH_APP_TRUST_AND_CONSENT.md](./SARAH_APP_TRUST_AND_CONSENT.md), [SNET_01_MASTER_FUNCTIONAL_SPEC.md](./SNET_01_MASTER_FUNCTIONAL_SPEC.md), `services/api/routeRegistry.js`, `services/database/schema.js`.

---

## Existing capabilities baseline (preserve, do not rebuild blindly)

The following are **implemented in the repository** and/or **documented as shipped in the SNET programme**. SN-01 treats them as **architectural assets to extend**. **Production readiness** must be validated per environment (Railway/Netlify/Firestore env vars, `STORAGE_BACKEND`, deploy parity) — implementation in repo ≠ every path exercised in prod.

| Capability | Primary evidence | Implementation status (repo) | Production readiness |
|------------|------------------|------------------------------|----------------------|
| SN-ID org entities | `networkEntities`, `networkRefs`, `services/network/*` | **Done** (SNET-01a) | Confirm Firestore + backfill in prod |
| Discover + search | `GET /api/network/v1/directory/search`, Sarah App Discover | **Done** (SNET-01b, 05) | Live when API + published listings exist |
| Listing publish | Portal `network.js`, `PUT/POST …/listing/publish` | **Done** (SNET-03) | Tenant-manager gated |
| Verification | `networkVerificationCases`, platform queue APIs | **Done** MVP+ (SNET-04, 2.0 evidence blobs) | Officer RBAC partial |
| Moderation | `networkModerationCases`, report API | **Done** (SNET-10) | MC UI; role expansion TBD |
| Connections | `networkConnections`, grants | **Done** (SNET-07, 11) | Sarah App wired by `snId` |
| Status integration | `networkConsumerStatusPosts`, `status-feed`, Sarah App Status UI | **Done** (recent consumer + org paths) | **Protected — see §H** |
| Platform Network ops in MC | `admin/js/admin/modules/sarah-network.js`, `/api/platform/network/v1/*` | **Done** pilot (SNET-09+) | To migrate to Network Admin (§E) |
| Consumer API boundary | `/api/network/v1/*` | **Established** | Versioning policy in §F |

**Consumer boundary rule (unchanged):** Sarah App and external clients use **`/api/network/v1/*`** for network member operations. ZiricAI internal platform operations use **`/api/platform/*`** (including today's network moderation/verification admin). SN-01 does **not** rename or break these paths.

---

## SN-01A — Platform architecture

### A.1 Purpose

Sarah Network is an **independently governed platform** in the ZiricAI ecosystem: identities, publishing, discovery, relationships, marketplace-shaped commerce, messaging, intelligence, trust, and commercial services — with its **own operations product**, not as a submodule of Sarah App or Mission Control.

### A.2 Ecosystem placement

```mermaid
flowchart TB
  subgraph clients [Client surfaces]
    SA[Sarah App - consumer UX]
    CP[Company Portal - tenant UX]
    NA[Network Administration - future standalone]
    MC[Mission Control - ZiricAI internal only]
  end
  subgraph sn [Sarah Network platform]
    API["/api/network/v1 consumer APIs"]
    PADM["/api/platform/network/v1 ops APIs - interim"]
    CORE[Network domain services]
    INTEL[Intelligence pipeline - SN-07 build]
  end
  subgraph shared [Shared platform - bounded reuse]
    AUTH[Firebase identity]
    GW[API gateway / Express host]
    NOTIF[Notifications infrastructure]
    STORE[Object storage / media blobs]
    OBS[Observability]
  end
  subgraph other [Adjacent Sarah domains - not owned by Network]
    PS[Personal Sarah + Personal Knowledge]
    CS[Company Sarah + Company Knowledge]
  end
  SA --> API
  CP --> API
  NA --> PADM
  MC -.->|platform health only; not member ops target state| GW
  API --> CORE
  PADM --> CORE
  CORE --> INTEL
  PS -->|AI Gateway tools only| CORE
  CS -->|AI Gateway tools only| CORE
  CORE --> AUTH
  CORE --> STORE
```

### A.3 Logical service domains (target)

Maps Spencer’s twelve divisions to deployable modules (may remain **modules in one Network service** until scale demands split):

| Domain | Responsibility | Repo anchor (today) |
|--------|----------------|---------------------|
| Network Identity | Profiles, handles, identity types, bindings to Firebase uid | `consumerProfileService`, `networkEntityService` (org); person profile TBD |
| Organisation | Business/institution records, membership | Tenants + `networkEntities` kind `org` |
| Publishing | Status posts, media, scheduling (future) | `networkPresenceRoutes`, `networkConsumerStatusPostService` |
| Feed | Timeline composition, ranking | Client merge + `status-feed`; dedicated Feed service later |
| Social Graph | Follow/subscribe/connect/block | `networkConnectionRoutes`, `networkConnections` |
| Discovery | Search, directories, suggest | `networkSearchRoutes`, `NetworkSearchProvider` |
| Marketplace | Product/service listings, enquiries | **Greenfield** atop listing model |
| Messaging | Network enquiries, B2C inboxes | Enquiries + chat index; full network DM later |
| Events & opportunities | Typed listings | Subscriber events partially; jobs/events greenfield |
| Intelligence | Extract, classify, trend, freshness | **Greenfield** (§G) |
| Network AI Gateway | Tool surface for Personal/Company Sarah | Partial via reception/enquiry; expand in SN-08 |
| Trust | Verification, reputation signals | Verification + moderation stores |
| Moderation | Reports, queues, appeals | `networkModerationCases` |
| Advertising | Sponsored placement | Stubs in feed/Discover; RS programme |
| Analytics | Aggregated network metrics | Search stats, presence metrics; expand |
| Transactions | Orders, payments | Out of SN-01 implementation scope |
| Network Admin | Member/content/commercial ops | MC module today → standalone (§E) |

### A.4 Architectural principles

1. **Feed independence:** Publishing and feed read paths must succeed if intelligence workers are down (§G).  
2. **Source of truth:** A deleted or superseded post/listing must not appear as current in intelligence or Sarah answers (freshness + tombstones).  
3. **No knowledge bleed:** Network APIs do not read Personal Knowledge or Company Knowledge collections without explicit grants and gateway policies (§D).  
4. **snId authority:** Consumers resolve organisations by **SN-ID**; `companyId` is server-internal (SNET rule, retained).  
5. **Preserve Status:** No SN-02+ work may ship without §H acceptance.

### A.5 Deployment topology (current → target)

| Layer | Today | Target (standalone platform) |
|-------|-------|------------------------------|
| Sarah App | `sarah.ziricai.com` (Netlify `users/`) | Unchanged; Network UX remains reachable from App |
| API | Railway `ziricai-production` (shared Express) | Same host acceptable if **domain boundaries** in code/router are clear; optional `api.network.*` alias later |
| Network Admin | `admin.ziricai.com` → MC module | **`network-admin.ziricai.com`** (or equivalent) separate static app + auth |
| Mission Control | `admin.ziricai.com` | Retains ZiricAI ops only; **no** network member PII as primary workload |

Shared Railway/Express is acceptable for SN-02+ **if** Network code lives under `services/network/` and platform routes are clearly namespaced — physical microservices are not required for SN-01.

---

## SN-01B — Identity architecture

### B.1 Definitive model (Spencer 2026-12-12)

```
Firebase Auth uid (account owner)
├── Individual Network Identity (exactly one per human on the network)
│     combined personal + public facets
│     visibility: public | followers | connections | private (per field/post)
│     handle: unique network handle (future SN-02)
│     links: userProfiles/{uid} consumer record (Sarah App registration)
├── Business / org profiles (0..n)
│     sn_org_* entity + companyId tenant
│     roles: owner, manager, delegated admin, agent representative (future)
└── Other org profiles (0..n)
      institution, government, creator-on-behalf-of-org, etc.
```

**Explicit non-goals:**

- Do **not** mint separate `sn_per_public` and `sn_per_private` for the same human.  
- Public figure presence is **visibility + verification badge + delegation**, not a second person entity.  
- A celebrity’s **manager** is a **delegated role** on the individual or org profile, not owner of the underlying Firebase account.

### B.2 Identity types (taxonomy)

| Type | `entityKind` (proposed) | Owner | Notes |
|------|-------------------------|-------|-------|
| Individual | `person` (new) | Firebase uid | One per uid; extends consumer profile |
| Business | `org` (exists) | Tenant + linked uids | Maps to `companyId` |
| Institution | `org` + `organisationType` | As business | Same SN-ID machinery |
| Government | `org` + taxonomy flag | As business | Stronger verification tier |
| Creator brand | `org` or `person` extension | Policy TBD in SN-02 | Prefer org if monetising as business |
| Public figure | **Not a separate kind** | Individual profile | Verification category `official_representative` |

### B.3 Membership and delegation

| Relation | Meaning |
|----------|---------|
| `ownership` | Full control of org profile |
| `workspace_admin` | Portal/network listing publish (today: `canManageWorkspace`) |
| `verification_officer` | Platform role (partial today) |
| `profile_delegate` | Post/announce on behalf of individual (public figure manager) |
| `inbox_delegate` | Read/reply network messages only |

Delegation records must be **auditable**, **revocable**, and **scoped** (no blanket Firebase account sharing).

### B.4 Relationship to Sarah App consumer profile

- `userProfiles/{uid}` remains the **Sarah App consumer account** (registration, phone, country, Personal Sarah eligibility).  
- SN-02 introduces **`networkPersonProfiles/{uid}`** or equivalent **1:1** extension holding network handle, visibility defaults, and graph stats — design choice in SN-02, documented here as recommended.  
- Org profiles continue to use **`networkEntities` + `businessDirectory` published snapshot**.

---

## SN-01C — Data architecture

### C.1 Data domains (ownership)

| Domain | Owner | Storage (current / planned) |
|--------|-------|-----------------------------|
| Firebase Auth | Identity platform | Firebase |
| Consumer account | Sarah App / U1 | `userProfiles`, `userPreferences` |
| Individual network identity | Sarah Network | **New** person profile doc + visibility ACLs |
| Org network identity | Sarah Network | `networkEntities`, `networkRefs` |
| Published directory card | Sarah Network | `businessDirectory` (denormalised read model) |
| Listing draft | Sarah Network + tenant | Tenant-scoped listing service state |
| Status posts (consumer) | Sarah Network | `networkConsumerStatusPosts` + reactions/comments |
| Status posts (org) | Sarah Network | `networkStatusPosts` |
| Social graph | Sarah Network | `networkConnections` |
| Consent grants | Sarah Network | `networkConsentGrants` |
| Verification | Sarah Network | `networkVerificationCases`, evidence blobs |
| Moderation | Sarah Network | `networkModerationCases`, `networkAdminAudit` |
| Search stats | Sarah Network | `networkSearchStats` |
| Intelligence records | Sarah Network | **New** `networkIntelligenceRecords` (proposed) |
| Trend snapshots | Sarah Network | **New** `networkTrendSnapshots` (proposed) |
| Personal Knowledge | User | Separate collections — **no Network write** |
| Company Knowledge | Tenant | Tenant KB — **no Network bulk read** |
| ZiricAI governance | Mission Control | Platform governance consumers — **not** Network member ops |

### C.2 Key relationships (ER summary)

- `uid` **1 — 1** `personNetworkProfile` (proposed)  
- `uid` **1 — n** `networkMembership` (org roles)  
- `sn_org_*` **1 — 1** `companyId` (ref via `networkRefs`)  
- `sn_org_*` **1 — n** `publishedListing` snapshot in `businessDirectory`  
- `sn_org_*` **1 — n** `networkStatusPosts`  
- `uid` **1 — n** `networkConsumerStatusPosts`  
- `consumerPost` / `orgPost` **n — n** engagement (reactions, comments)  
- `uid` **n — n** `snId` via `networkConnections`  
- `post` **0 — 1** `intelligenceExtractions` (async, versioned)  
- `listing` **0 — n** `marketplaceItems` (future SN-05)

### C.3 Lifecycle rules

| Object | Create | Update | Delete / unpublish | Intelligence |
|--------|--------|--------|-------------------|--------------|
| Status post | Author | Author / delegate | Soft-delete or tombstone | Reprocess; mark stale |
| Listing | Tenant manager | Draft/publish flow | Unpublish removes from Discover | Remove from product intelligence |
| Connection | Consumer action | State machine | Block / disconnect | N/A |
| Verification case | Tenant submit | Officer decision | Archival policy | N/A |
| Intelligence record | Worker | Version bump | Supersede when source deleted | TTL + freshness |

### C.4 Indexing and read models

- **Discover/search** reads **published directory** + in-process or Firestore-backed search provider (swappable).  
- **Feed** reads mixed consumer + org posts (`status-feed` API); ranking may evolve to Feed service.  
- **Intelligence** reads **derived stores**, never raw Personal/Company Knowledge.

---

## SN-01D — Permissions architecture

### D.1 Planes of access

| Plane | Who | What |
|-------|-----|------|
| Public | Anonymous / signed-out | Listed directory search, public profiles, public status where policy allows |
| Member | Authenticated consumer | Connections, consumer status, reports, notifications |
| Tenant member | Portal user | Listing draft, org status, subscriber events, verification submit |
| Delegate | Granted role | Scoped actions on individual or org profile |
| Network operator | Network Admin role | Moderation, verification, entity suspend, commercial ops |
| Platform operator | Mission Control | ZiricAI health, billing, tenant provision — **not** routine network moderation (target) |
| Sarah AI | Personal/Company Sarah via gateway | Tool calls only; no raw SQL/Firestore pass-through |

### D.2 Knowledge separation (mandatory)

| Data class | Personal Sarah | Company Sarah | Network public | Network intelligence |
|------------|----------------|---------------|----------------|----------------------|
| Personal Knowledge | Read (user) | **Deny** | **Deny** | **Deny** unless user publishes to network |
| Company Knowledge | **Deny** | Read (tenant) | **Deny** | **Deny** unless published listing/post |
| Public Status | Via tool | Via tool | Read | May extract |
| Private Status | Author only | Tenant only | Audience ACL | **Deny** extraction |
| Directory listing | Via tool | Via tool | Read | May extract offers |
| DMs / enquiries | Participant | Tenant inbox | Participant | **Deny** by default |

### D.3 Consent and grants

Existing `networkConsentGrants` scopes (e.g. subscription, connection) extend to:

- `network_intelligence_public` (future: opt-in to featured trending)  
- `delegate_profile_manage`  
- `delegate_inbox_manage`  

Grants: **entity-scoped**, **expiring**, **revocable**, **audited**.

---

## SN-01E — Network Administration

### E.1 Problem

Today, **Network Operations** lives inside Mission Control (`sarah-network.js`, tabs: Overview, Entities, Verification, Moderation, Search, Access). That was appropriate for **SNET pilot**; it conflicts with Spencer’s target: **Mission Control = ZiricAI business**; **Network Admin = member ecosystem**.

### E.2 Target product

**Sarah Network Administration** (working name):

- Separate Netlify site (proposed: `network-admin.ziricai.com`)  
- Separate navigation IA: Members, Content, Trust, Intelligence ops, Commercial, Platform config  
- Authenticates via same Firebase pool **but** requires **Network role grants** (`network.*` permissions — partial today)  
- **No** ZiricAI tenant billing, **no** Sarah Users consumer directory (that stays MC governance)

### E.3 Migration strategy (no MC refactor in SN-01)

| Phase | Action | Risk |
|-------|--------|------|
| M0 | Document parity matrix: MC Network tabs ↔ future Network Admin | None |
| M1 | Extract shared API client + UI components to `js/network-admin/` (copy from `js/admin/modules/sarah-network.js`) | Low — still SN-02 |
| M2 | Deploy standalone shell; **read-only** mirror of MC data | Low |
| M3 | Dual-write audit: actions only from Network Admin; MC module read-only banner | Medium |
| M4 | Disable MC Network write paths for non-platform roles | Medium — comms needed |
| M5 | MC retains **platform health** widget only (stats, queue depth, error rates) | Low |

**Mission Control retained visibility:** `/api/platform/network/v1/stats` health-style metrics for Spencer — not case-by-case member editing.

### E.4 Role model (target)

Extend existing platform network roles (`verification_officer`, `search_admin`, etc.) into a **Network RBAC matrix** documented in SN-02. Superadmin bypass remains for break-glass only.

---

## SN-01F — API architecture

### F.1 URL families (illustrative — do not change in SN-01)

**Consumer (Sarah App, Portal where consumer-scoped):**

- `/api/network/v1/directory/*` — search, suggest  
- `/api/network/v1/entities/:snId/*` — public profile, metrics  
- `/api/network/v1/connections/*` — graph  
- `/api/network/v1/status-feed`, `consumer-status-posts`, `status-posts/*` — Status  
- `/api/network/v1/my-*` — notifications, organisations, preferences  

**Tenant (Portal):**

- `/api/network/v1/orgs/:companyId/listing`, `status-posts`, `verification`, `subscriber-events`  

**Platform (interim Network Admin — migrate UI, not necessarily paths):**

- `/api/platform/network/v1/*` — entities, verification, moderation, search-config, roles  

**Future admin-dedicated prefix (SN-02+ decision):**

- `/api/network-admin/v1/*` may alias platform routes for clarity; **deprecation** of mixed `/api/platform/network` is a migration topic, not SN-01.

### F.2 Versioning

- Consumer APIs remain **`v1`** until breaking change requires `v2`.  
- Additive fields only on Status feed during SN-02–03 unless §H sign-off.

### F.3 Network AI Gateway (target)

```
Personal Sarah / Company Sarah
        │
        ▼
  NetworkAIGateway (auth + rate limit + audit)
        │
        ├── discover.search
        ├── entity.profile.get
        ├── listing.verify_freshness
        ├── trend.query (category, region)
        ├── enquiry.send (business)
        └── intelligence.explain_source
        │
        ▼
  Domain services (read-only or consent-gated writes)
```

**Rules:**

- Tools return **attributed, freshness-stamped** results.  
- No tool returns bulk exports or cross-tenant data.  
- Sponsored results include `disclosure: sponsored`.  
- Gateway logs: `uid`, `tool`, `snId`, `timestamp`, `requestId`.

---

## SN-01G — Intelligence architecture

Network Intelligence is a **first-class platform division**, not a post-MVP optional extra.

### G.1 Objectives

1. Transform **authorised** network activity into **structured, searchable records**.  
2. Power **trends** (products, services, businesses, topics, events, locations).  
3. Supply **Personal Sarah** and **Company Sarah** with **permission-aware** answers.  
4. Maintain **freshness** and **provenance** — never treat deleted posts as current facts.

### G.2 Pipeline (async, feed-independent)

```mermaid
flowchart LR
  subgraph ingest [Ingest triggers]
    PUB[Post published / updated / deleted]
    LST[Listing published / unpublished]
    ENG[Engagement thresholds - optional]
  end
  subgraph queue [Job queue]
    Q[networkIntelligenceJobs]
  end
  subgraph workers [Workers]
    CL[Classify content type]
    EX[Extract entities - product, price, place]
    EM[Entity match / resolve snId]
    VAL[Source validation rules]
    WR[Write intelligence record]
  end
  subgraph stores [Stores]
    IR[networkIntelligenceRecords]
    TR[networkTrendSnapshots]
  end
  subgraph consumers [Consumers]
    GW[Network AI Gateway]
    REP[Reports / analytics products]
  end
  PUB --> Q
  LST --> Q
  ENG --> Q
  Q --> CL --> EX --> EM --> VAL --> WR
  WR --> IR
  WR --> TR
  IR --> GW
  TR --> REP
```

### G.3 Record shape (proposed)

Each intelligence record includes:

- `recordId`, `schemaVersion`  
- `sourceType` (`status_post`, `listing`, `event`, …)  
- `sourceId`, `publisherSnId`, `publishedAt`, `observedAt`  
- `contentHash` (detect edits)  
- `extractedEntities[]` (product, service, price, location, offerDates)  
- `confidence` + `extractionModelVersion`  
- `visibility` (public / restricted)  
- `freshnessStatus` (`current`, `stale`, `withdrawn`)  
- `permissions` (what Sarah tools may cite)

### G.4 Trend categories (Spencer §10.2)

Products, services, businesses, people (public metrics only), creators, topics, events, locations — each with:

- Growth rate, reach, engagement velocity, search demand, recency decay  
- Anti-gaming: cap follower-weight, detect burst anomalies  

### G.5 Advertisement vs intelligence

Posts marked **sponsored** or classified as **advertisement** enter intelligence with `claimType: promotional` — Sarah must **not** state promotional copy as verified stock or fact.

### G.6 Failure modes

| Failure | Required behaviour |
|---------|-------------------|
| Worker backlog | Feed, publish, search still work |
| Extraction error | Post visible; intelligence record absent or `failed` |
| Model unavailable | Retry with backoff; no user-facing error on feed |
| Source deleted | `freshnessStatus: withdrawn`; gateway excludes from answers |

---

## SN-01H — Status protection (non-regression)

### H.1 Protected scope

**In scope for protection:**

- Sarah App **Status** route and UI (`users/js/app.js`: `renderFeedCard`, `renderStatusPage`, feed engagement)  
- Consumer APIs: `GET /api/network/v1/status-feed`, `consumer-status-posts/*`, `status-posts/:id/comments`, `react`  
- Org status APIs under `/api/network/v1/orgs/:companyId/status-posts`  
- Media persistence path for consumer images (`chatMediaBlobStore` / listing media patterns)  
- Live bridge methods in `users/js/live-bridge.mjs` for status + comments  

**Out of scope for modification without §H sign-off:**

- Response JSON shapes consumed by shipped Sarah App builds  
- Post ID formats (`csp_*`, tenant post ids)  
- Feed ordering semantics (newest-first baseline)

### H.2 Acceptance tests (existing — must stay green)

| Test / script | Area |
|---------------|------|
| `npm run test:snet-programme` | Network regression suite |
| Consumer status tests (if present in repo) | API |
| Manual UAT: Spencer Status checklist | UX |

**SN-02 gate:** Any PR touching `networkConsumerStatusPostService.js`, `networkPresenceRoutes.js` Status sections, or Status UI requires:

1. Automated programme tests green  
2. Explicit **STATUS-OK** note in PR / working report  
3. Spencer smoke on `sarah.ziricai.com` Status tab  

### H.3 Allowed future enhancements (with guardrails)

- Additional post types, scheduling, polls — **additive** APIs and UI  
- Intelligence side-effects — **async only**, no blocking publish path  
- Feed ranking experiments — feature-flagged; default preserves current ordering until benchmarked  

---

## SN-01I — Security and governance

### I.1 Privacy (POPIA + cross-border)

- Lawful basis documented per processing purpose (directory, intelligence, ads).  
- Data minimisation on analytics (aggregates only).  
- Cross-border: Firebase/Railway regions documented; DPA register entry for Network Admin.  
- User rights: export/delete paths coordinated with consumer account deletion (SN-02 policy).  

### I.2 Trust and verification

Verification proves **identity or authority category**, not truth of every post. Badge types: identity, business, institution, government, official representative.

### I.3 Moderation

Human appeal path for suspension; no permanent auto-ban on AI-only signal. Audit: `networkAdminAudit` retained.

### I.4 Security controls

- Server-only Firestore for network collections  
- Rate limits on publish, report, search (extend to intelligence gateway)  
- Media upload tokens, MIME checks, malware scan hook (stub exists Phase 2.x)  
- Audit logs for admin actions and gateway tool calls  

---

## SN-01J — Migration and delivery plan

### J.1 Programme phases (after SN-01 sign-off)

| Phase | Focus | Depends on |
|-------|-------|------------|
| SN-02 | Network core: person profile, handle, delegation model | SN-01 B/C/D sign-off |
| SN-03 | Publishing & graph extensions (Status **additive only**) | §H |
| SN-04 | Discovery expansion (people, professionals) | SN-02 |
| SN-05 | Marketplace entities + enquiries | SN-04 |
| SN-06 | Network messaging + events/opportunities | SN-05 partial |
| SN-07 | Intelligence pipeline MVP (extract + search, not full trends) | SN-03 posts/listings stable |
| SN-08 | Sarah AI Gateway tools | SN-07 partial |
| SN-09 | Trust/moderation scale + appeals | SN-02 |
| SN-10 | Commercial (sponsored, analytics SKUs) | SN-04, 07 |
| SN-11 | Transactions | Product decision later |
| SN-12 | Network Admin standalone + MC demotion | SN-09 |

### J.2 Acceptance gates

Each phase ships with:

- Architecture delta doc (short)  
- Test plan green  
- Spencer UAT where UX-facing  
- **No Status regression** (§H)  

### J.3 Immediate actions (post SN-01 product approval)

1. **SN-02 kickoff** — person profile, handle, delegation (schema + API + tests); honour §H on every change.  
2. **Astra** — optional inline comments on this pack; product baseline is locked.  
3. **Sequencing** — SN-07 intelligence remains on the critical path per charter; do not defer past SN-03 stabilisation (§J.1).  

---

## Sign-off block

| Role | Name | SN-01 pack reviewed | Date |
|------|------|---------------------|------|
| Product | Spencer Gore | **Approved** | 2026-12-12 |
| Tech director | Astra | (optional review) | |
| Implementation | Cursor agent | Prepared 2026-12-12 | 2026-12-12 |

---

*End of SN-01 architecture pack. SN-02 implementation authorised under §J and §H.*