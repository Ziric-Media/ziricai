# College Industry Preset (ZiricAI Education)

**Preset ID:** `ziricai-education-college-v1`  
**Preset version:** `1.0.0-rosetec-pilot`  
**Production-ready:** **No** — Rosetec must pass **ROSTEC-06** acceptance before we declare Level 1 production-ready.

---

## Purpose

Move from **building each college as a project** to **one reusable college platform** with **per-tenant configuration** (Level 2) and rare **extensions** (Level 3).

| Level | What it is |
|-------|------------|
| **L1 — Industry preset** | Shared architecture, modules, workflows, Sarah routing, onboarding engine |
| **L2 — Institutional configuration** | Branding, campuses, programmes, fees, policies, KB pack, users |
| **L3 — Institution extensions** | Bespoke rules that cannot be expressed in L2 |

**Rule:** Never hard-code Rosetec programmes, fees, or policies in shared college platform code. Rosetec lives in a **KB pack** + **pilot registry** entry only.

---

## Architecture (from Rosetec pilot)

Decisions to standardise across college tenants:

- Student-centric data model  
- Institution → campus → department → programme → class hierarchy  
- Student identity linked to Personal Sarah; college access separated from private Personal data  
- Lecturer / administrator permissions  
- Attendance reporting ≠ official attendance decisions  
- Reusable admissions and student lifecycle workflows  

**Capability map (reuse vs configure):**

| Component | Reuse or configure |
|-----------|-------------------|
| Student database architecture | Reuse |
| Admissions workflow | Reuse + configure |
| Student registration | Reuse + configure |
| Attendance engine | Reuse + configure |
| Class / module management | Reuse + configure |
| Student Sarah App | Reuse |
| Sarah Tasks integration | Reuse |
| Company Sarah architecture | Reuse + configure |
| College portal interface | Reuse + configure |
| Branding, programmes, fees, calendar, roles | **Configure (L2)** |
| Knowledge base | **Create per institution (L2 pack)** |

---

## Three colleges — one preset

```mermaid
flowchart TB
  subgraph L1[ZiricAI College Preset]
    SM[Student management]
    ADM[Admissions]
    ATT[Attendance]
    CS[Company Sarah]
    SS[Student Sarah / My College]
  end
  L1 --> P1[Pilot: Rosetec]
  L1 --> P2[Pilot: College B]
  L1 --> P3[Pilot: College C]
```

Each pilot has its own tenant, Firestore isolation, KB pack, and L2 settings. Same code paths.

---

## Education profiles (future)

One education foundation; specialised profiles:

| Profile | Examples |
|---------|----------|
| `college_fet` | NATED, NC(V), vocational (Rosetec) |
| `university` | Faculties, degrees, research |
| `private_college` | Qualifications, modules |
| `high_school` | Grades, guardians, reports |
| `tvet` | Workshops, practical assessments |
| `training_academy` | Short courses, cohorts |

Defined in `services/education/collegeIndustryPreset.js` as `COLLEGE_EDUCATION_PROFILES`.

---

## College Onboarding Engine (7 steps)

| Step | ID | Layer |
|------|-----|-------|
| 1 | `create_institution` | L1+L2 |
| 2 | `configure_institution` | L2 |
| 3 | `configure_academics` | L2 |
| 4 | `configure_administration` | L2 |
| 5 | `configure_sarah` | L1+L2 |
| 6 | `activate_students` | L2 |
| 7 | `test_and_launch` | L1 |

**CLI (readiness today):**

```bash
npm run onboard:college
npm run onboard:college -- rostec-college
railway run node scripts/onboard-college-institution.mjs rostec-college
```

Implementation: `services/education/collegeOnboardingEngine.js`

Guided UI wizard is a future portal product; the engine and checklist are in-repo now.

---

## Code map (Level 1)

| Asset | Path |
|-------|------|
| Preset + profiles + pilot registry | `services/education/collegeIndustryPreset.js` |
| Tenant detection (re-export) | `services/education/collegeInstitutionPreset.js` |
| KB pack registry (L2 content by pack id) | `services/education/collegeKbPackRegistry.js` |
| Generic KB seed | `services/education/seedCollegeInstitutionKnowledge.js` |
| Onboarding / readiness | `services/education/collegeOnboardingEngine.js` |
| Company Sarah college turn | `services/sarah/company/companyReceptionCollegeChat.js` |
| KB retrieval + format rules | `services/education/collegeInstitutionChatTools.js` |

---

## Onboarding College B (operator outline)

1. **Create tenant** — new `companyId`, apply `defaultCollegeTenantSettings({ ... })`, industry Education / organisationType college.  
2. **Register L2 pack** — add `college-b-institutional-v1` in `collegeKbPackRegistry.js` (+ `services/storage/college-b/` or institution module).  
3. **Register pilot** (optional) — `COLLEGE_PILOT_REGISTRY.collegeB` with `kbPackId`.  
4. **Seed KB** — `COLLEGE_COMPANY_ID=college-b COLLEGE_KB_PACK=college-b-institutional-v1 npm run seed:college-knowledge`  
5. **Provision portal / academics** — reuse modules from Rosetec programme when merged to `main` (ROSTEC-01–06).  
6. **Run readiness** — `npm run onboard:college -- college-b`  
7. **Acceptance gate** — institution-specific checklist (mirror ROSTEC-06).

No new Company Sarah routing code required if college flags are set correctly.

---

## Rosetec pilot (reference L2 pack)

| Field | Value |
|-------|--------|
| `companyId` | `rostec-college` |
| `kbPackId` | `rostec-institutional-v1` |
| KB modules | `services/storage/rostecKb*.js` |
| Seed | `npm run seed:rostec-knowledge` (wrapper) or `seed:college-knowledge` |

See `docs/education/COLLEGE_KNOWLEDGE_PIPELINE.md`.

---

## Related programmes

- **ROSTEC-00B** — institution approval of programmes/fees before `institution_approved` KB.  
- **ROSTEC-06** — preset not production-ready until signed off.  
- **EDUCare** — sibling education preset (`docs/education/EDUCARE_KNOWLEDGE_PIPELINE.md`); colleges must not route to Educare (`educareIndustryPreset.js` excludes college tenants).