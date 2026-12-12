# SARAH NETWORK — Programme charter (December 2026)

**Programme name:** SARAH NETWORK  
**Objective:** Design and operate an independent, multi-identity social, discovery, commerce, and intelligence platform within the ZiricAI ecosystem — not an extension of Sarah App or Mission Control.

**Authority:** Spencer Gore (product) · Astra (programme architecture) · Cursor (implementation audits and delivery)

---

## 1. Ecosystem boundaries (locked intent)

| Surface | Role |
|--------|------|
| **Sarah App** | Consumer UX: Personal Sarah, Tasks, Knowledge, News, and **client** access to Network features |
| **Company environments** | Company Sarah, tenant ops, portal listing publish |
| **Sarah Network** | Identities, publishing (Status), graph, Discover, marketplace-shaped listings, messaging, intelligence, trust, commercial network services, **Network Administration** |
| **Mission Control** | ZiricAI internal operations (tenants, billing, platform health, governance). **Not** day-to-day control of network member data |

**Non‑negotiable data boundaries**

- Public network intelligence ≠ Company Knowledge ≠ Personal Knowledge  
- Firebase login ≠ automatic access to every profile/org linked to that person  
- Feed and publishing must **not** depend on the intelligence pipeline being up  

---

## 2. Twelve platform divisions → current repo mapping

This maps Spencer’s twelve divisions to **what exists today** (branch `recovery/sarah-tasks-integration`, Dec 2026). It is a **gap map**, not a claim that the standalone platform is finished.

| # | Division | In repo today (reuse / extend) | Gap vs standalone platform |
|---|----------|--------------------------------|----------------------------|
| 01 | Identity & profiles | Consumer `userProfiles`, SN-ID org entities (`sn_org_*`), listing publish, public profile API; **no** person/public-figure entity types in production | Multi-identity types (public figure, professional, institution, government, creator); handles; delegated managers |
| 02 | Status & publishing | **Working** consumer status posts + company status (`/api/network/v1/status-*`, Sarah App Status UI) | Scheduling, drafts, polls, rich types beyond text/image/video; pin; do not break current Status |
| 03 | Connections | `networkConnections`, follow/subscribe/connect, Sarah App wiring (SNET-11) | Relationship types (representation, partnership); mutual vs follow policies |
| 04 | Discovery | `GET /api/network/v1/directory/search`, Discover in Sarah App (live) | People/public figures/products/events as first-class directory objects |
| 05 | Marketplace | Listings are **directory/profile-shaped**, not separate product/service SKUs | Structured product/service records, stock, enquiries → orders |
| 06 | Communication | Company Sarah chats, network enquiries; **not** duplicate of Personal Sarah | Network DM layer, business inboxes, team inboxes |
| 07 | Events & opportunities | Subscriber events / my-updates (org announcements) | Jobs, tenders, events as typed listings |
| 08 | Network intelligence | Search stats, no full extraction pipeline | Entity extraction, trends, freshness, reports |
| 09 | Sarah integration | Reception, grants, limited tools | Permission-aware Network AI Gateway for Personal/Company Sarah |
| 10 | Trust & safety | Verification cases, moderation queue, reports; MC module `sarah-network.js` | Appeals, impersonation ops at scale; **move ops UI out of MC** |
| 11 | Commercial services | Ads rails in Sarah News/feed stubs; revenue infra partial | Sponsored discover, analytics SKUs, commissions |
| 12 | Network administration | **`admin/` → Sarah Network** page (`/api/platform/network/v1/*`, scoped roles partial) | **Dedicated Network Operations** host, separate from MC shell |

**Prior programme:** SNET-01a through SNET-12 and Phases 2.0–2.2 delivered the **vertical slice** (org SN-ID, Discover, listing, verification, moderation, connections, status integration). See [SNET_PROGRAMME_MILESTONES.md](./SNET_PROGRAMME_MILESTONES.md).

**This programme** is the **platformisation** layer: identity taxonomy, marketplace, intelligence, commerce, and **administrative separation**.

---

## 3. Milestone programme (proposed)

Aligned to Spencer’s §29, reconciled with completed SNET work:

| ID | Name | Notes |
|----|------|--------|
| **SN-00** | Existing system & boundary audit | **Read-only.** Refresh Nov 2025 audit for Status, consumer profiles, Firestore, MC vs Network APIs. **No Status regressions.** |
| **SN-01** | Product definition & domain architecture | PRD, data model, identity model, permission matrix, API families, **Network Admin vs MC** ADR |
| **SN-02** | Network core | Multi-identity registry, org membership, roles (incl. representatives) |
| **SN-03** | Publishing & social graph | Extend Status **in place**; comments/reactions parity; graph |
| **SN-04** | Discovery & directories | People, professionals, categories; keep current search provider swappable |
| **SN-05** | Marketplace | Product/service entities, enquiries (no payments v1) |
| **SN-06** | Communications & opportunities | Network messaging; events/jobs/opportunities |
| **SN-07** | Network intelligence | Async pipeline; trends; sourced memory |
| **SN-08** | Sarah integration | AI Gateway tools, rate limits, audit |
| **SN-09** | Trust, verification, moderation | Operational workflows; appeals |
| **SN-10** | Commercial | Sponsored placement, analytics products |
| **SN-11** | Transactions & integrations | Paystack, etc. |
| **SN-12** | Network operations & scale | **Standalone admin**, DR, performance acceptance |

**SN-00 rule:** No code, migrations, or deploys that change the working Status experience.

---

## 4. SN-00 refresh findings (summary, Dec 2026)

Full detail: extend [SNET_00_FOUNDATION_ARCHITECTURE_AUDIT.md](./SNET_00_FOUNDATION_ARCHITECTURE_AUDIT.md) with this delta.

### Protect (do not regress)

- Sarah App **Status** UI (`users/js/app.js` `renderFeedCard`, consumer status APIs, media blob path)  
- Live **Discover** + `directory/search`  
- **Listing publish** from Company Portal  
- **Connections** by `snId` (not raw `companyId` for auth)  

### Reuse as Network foundation

- API family prefix: `/api/network/v1/*` (consumer) and `/api/platform/network/v1/*` (platform ops today)  
- Services under `services/network/`, `services/api/network*Routes.js`  
- Durable entities, directory, verification, moderation stores (post SNET-02+)  

### Architectural debt for standalone platform

1. **Network Administration lives inside Mission Control** (`admin/js/admin/modules/sarah-network.js`) — correct for pilot, **wrong long-term** for Spencer’s §19–20.  
2. **Mission Control consumer directory** (Sarah Users) is ZiricAI governance, not Network member ops — keep separate.  
3. **Person / public-figure identities** not in entity registry (org-only SN-ID shipped).  
4. **Intelligence** and **marketplace** not separated from Status/listing model.  
5. **Personal Sarah** still must not read private company or Personal Knowledge via Network shortcuts.  

### Deploy hygiene (Spencer / ops)

- Sarah App publish: `users/` is generated from `prototype/sarah-app-ux/` via `npm run prepare:users` — edit **users/** then sync, or edit prototype and sync back.  
- Admin publish: edit **`js/admin/`** (canonical), not only `admin/js/admin/`.  
- API: Railway from **clean worktree** ([RAILWAY.md](../deployment/RAILWAY.md)).  

---

## 5. Product decisions (required before SN-01)

**Locked 2026-12-12** (see §6):

1. **Multiple profiles per account** — Yes.  
2. **Public vs personal** — One combined profile with privacy/visibility controls.  
3. **Join model** — Open registration; verification = trusted/official badge, not join gate.  
4. **Marketplace** — Listings + enquiries first.  
5. **Topology** — One global network with country/region filters.

---

## 6. Decision log

| # | Decision | Choice | Date | By |
|---|----------|--------|------|-----|
| 1 | Multiple profiles per account | **Yes** — one account may own/manage multiple Network profiles (personal, business, public figure, org roles) | 2026-12-12 | Spencer |
| 2 | Public vs personal identity | **One combined profile** with strong privacy/visibility controls (not separate public + private profiles) | 2026-12-12 | Spencer |
| 3 | Join model | **Open registration**; verification is for **trusted/official status**, not a gate to join or publish basics | 2026-12-12 | Spencer |
| 4 | Marketplace phasing | **Listings + enquiries first**; integrated payments/fulfilment later | 2026-12-12 | Spencer |
| 5 | Global vs federated network | **One global network** with country/region filters | 2026-12-12 | Spencer |

**SN-01 identity interpretation (definitive, Spencer 2026-12-12):**

One **Firebase account** (authenticated owner) may own or manage **multiple Network profiles**, structured as:

| Profile class | Rule |
|---------------|------|
| **Personal / public identity** | **One combined individual profile** per person — personal and public-facing facets use **privacy and visibility controls**, not duplicate `sn_per_*` records for “celebrity” vs “private”. |
| **Business profile** | **Separate** organisational identity (`sn_org_*` today) with tenant-scoped permissions. |
| **Other organisation profiles** | Additional org/institution profiles where the account has **ownership or delegated administration** (school, NGO, government page, etc.). |

This avoids duplicate personal and public-figure identities for the same human while still allowing multiple profiles under one login.

**Other SN-01 implications:**

- Trust tier is **badge/evidence-based**, not a gate to join or publish basics. Moderation and policy still enforce safety and misleading commercial claims.  
- Marketplace v1 is **structured records + enquiry APIs**, not checkout.

---

## 7. Next steps after decisions

1. **SN-01 pack:** [SN-01_ARCHITECTURE_PACK.md](./SN-01_ARCHITECTURE_PACK.md) — **product approved 2026-12-12** (Spencer Gore).  
2. **SN-02 (MVP shipped in repo):** Person profile API, @handle, delegations — see [SN-02_ARCHITECTURE_DELTA.md](./SN-02_ARCHITECTURE_DELTA.md). Status §H unchanged.  
3. **Status:** §H of SN-01 defines non-regression gates for all future Network work.  

---

*Document status: SN-01 approved. Programme entry: SN-02 implementation.*