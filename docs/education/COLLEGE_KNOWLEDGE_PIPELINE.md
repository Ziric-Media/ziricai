# College — Company Sarah knowledge ingestion and retrieval

**Preset:** College Industry (`ziricai-education-college-v1`)  
**Reference pack:** `rostec-institutional-v1` (pilot only — not shared platform data)

---

## End-to-end flow

```mermaid
flowchart LR
  A[Institution KB pack in storage/] --> B[collegeKbPackRegistry]
  B --> C[seedCollegeInstitutionKnowledge]
  C --> D[(tenant documents)]
  E[Applicant question] --> F[retrieveCollegeInstitutionKnowledge]
  F --> D
  F --> G[companyReceptionCollegeChat]
  G --> H[Sarah App reply]
```

| Step | Location |
|------|----------|
| L2 authoritative text | `services/storage/rostecKb*.js` (Rosetec); future `college-b-kb*.js` |
| Pack registration | `services/education/collegeKbPackRegistry.js` |
| Generic seed | `services/education/seedCollegeInstitutionKnowledge.js` |
| Pilot wrapper | `services/education/seedRostecKnowledge.js` |
| CLI | `scripts/seed-college-knowledge.mjs`, `scripts/seed-rostec-knowledge.mjs` |
| Routing | `collegeIndustryPreset.js` → `companyReceptionCollegeChat.js` |
| Retrieval | `collegeInstitutionChatTools.js` (anchors + format rules) |

---

## Adding a new institution pack

1. Add document builder module under `services/storage/` (no Rosetec imports in L1 code).  
2. Register pack in `collegeKbPackRegistry.js` (`documents`, `systemPrompt`, `anchorDocIds`, `version`).  
3. Seed: `COLLEGE_COMPANY_ID=<id> COLLEGE_KB_PACK=<pack-id> railway run node scripts/seed-college-knowledge.mjs`  
4. Verify: `npm run verify:rostec-college-chat` (generic college test to follow as `verify:college-preset`).

---

## Governance

- **provisional_published_online** — may summarise with confirm-with-admissions.  
- **billing_use: FORBIDDEN** on fee records until finance approves.  
- **institution_approved** — required before Sarah quotes fees as binding billing.

See `ROSTEC_KB_INSTITUTIONAL.md` when present in repo for Rosetec record taxonomy.