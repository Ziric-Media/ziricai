# SN-02 — Architecture delta (implementation)

**Baseline:** [SN-01_ARCHITECTURE_PACK.md](./SN-01_ARCHITECTURE_PACK.md) (approved 2026-12-12)  
**Status:** Implemented in repo (Network core MVP)

## Delivered

| SN-01 ref | Implementation |
|-----------|----------------|
| B.1 Individual identity | `ensurePersonEntity` → `networkEntities` kind `per`, `entityKind: person`, 1:1 `networkRefs/per__{uid}` |
| B.3 Delegation | `networkDelegations` — roles `profile_delegate`, `inbox_delegate`; person owner or org `canManageNetwork` grantor |
| C.1 Person extension | `networkPersonProfiles/{uid}` — headline, bio, `visibilityDefaults` |
| Handle | `networkRefs/handle__{normalized}` → `snId`; claim via `PUT /api/network/v1/me/handle` |
| F Consumer API | `networkPersonRoutes.js` — me/person-profile, me/profiles, me/delegations, people/:handle |

## Intentionally unchanged (§H)

- Status services and `/api/network/v1/*status*` routes — **no edits** in SN-02.
- Existing org SN-ID and `/api/network/v1/entities/*` — unchanged.

## Sarah App UI (SN-02)

- Live bridge: `fetchPersonNetworkProfile`, `patchPersonNetworkProfile`, `claimPersonNetworkHandle`, `fetchAccountNetworkProfiles`, `fetchPublicPersonByHandle`, delegation helpers.
- Profile: `@handle`, headline, public bio; claim-handle CTA; `#profile/h/{handle}` public route.
- Account: **Sarah Network profile** and **Profile delegates** settings sheets; delegate chips when the account manages delegated profiles.

## Follow-ups (SN-03+)

- Wire delegate roles into consumer Status publish and org post flows.
- Discover search for people by handle.
- Firestore handle tombstone / cooldown policy on handle changes.

## Tests

- `test/sn-02-network-core.test.mjs`