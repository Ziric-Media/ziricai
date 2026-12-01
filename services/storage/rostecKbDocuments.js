import { ROSTEC_VERIFICATION as V } from "./rostecKbMeta.js";
import { buildRostecKbDocument as doc } from "./rostecKbBuild.js";

/** @type {ReturnType<typeof doc>[]} */
export const ROSTEC_KB_DOCUMENTS = [
    doc({
        recordId: "ROSTEC-GOV-001",
        collection: "governance",
        title: "Sarah knowledge governance rules",
        type: "policy",
        verification: V.SYSTEM_REFERENCE,
        source: "ZiricAI ROSTEC programme + Rosetec brief",
        owner: "ZiricAI programme",
        content: `Sarah must:
• Use verified Rosetec sources as primary authority for policies, fees, programmes and campus facts.
• Distinguish institution-wide programmes from Rustenburg campus offerings (rustenburg_offered flag in catalogue records).
• Never invent course fees, registration amounts, admission rules, timetables, lecturer names or examination dates.
• Never promise admission, qualification outcomes or official attendance marks.
• Distinguish student-submitted attendance reports from official attendance records (staff decisions only).
• Refer unresolved or sensitive matters to authorised college staff.
• Version and campus-scope answers; do not expose private student records in general responses.
• When information is missing or outdated, state that transparently and refer to admissions.

Live data (applications, enrolments, class timetable, attendance history) comes only from authorised APIs for the linked student.`,
    }),

    doc({
        recordId: "ROSTEC-ABT-001",
        collection: "about",
        title: "Institutional identity",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "Public Rosetec materials — college confirmation required",
        owner: "Rosetec management",
        content: `Rosetec is described in public material as an educational institution providing further education and training across technical, vocational, business, information technology and health-related fields.

Publicly available information describes a mission of providing quality education that empowers individuals and enhances careers.

Published values (public sources) include: teaching and service delivery; professional conduct; good governance; mutual respect; non-racialism and non-sexism; honesty and integrity.

VERIFICATION REQUIRED: Official legal entity name, mission, vision and approved institutional description for Sarah.`,
    }),

    doc({
        recordId: "ROSTEC-ABT-002",
        collection: "about",
        title: "DHET registration identity",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "DHET Register of Private Colleges, 5 January 2026",
        owner: "Rosetec compliance / registration",
        content: `The DHET Register lists Rostec Technical FET College (Pty) Ltd, registration number 2010/FE07/027.

This registration confirms the entity on the register — it does NOT prove that every advertised programme is available at every campus or under the same regulatory authority.

Sarah must not cite registration alone as proof that a qualification is offered at Rustenburg.

See ROSTEC-REG-001 for Nov 2026 register delivery-site research.`,
    }),

    doc({
        recordId: "ROSTEC-REG-001",
        collection: "about",
        title: "DHET delivery sites — Vereeniging vs Rustenburg (Nov 2026)",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "DHET Register of Private Colleges, 25 November 2026",
        owner: "Rosetec compliance",
        content: `Research note (pending management resolution):

The DHET register dated 25 November 2026 lists Rostec Technical FET College (Pty) Ltd (2010/FE07/027) at a Vereeniging delivery site with qualifications listed against that entry. A Rustenburg delivery site was not found under that same entry in the current register extract reviewed.

Meanwhile Rustenburg-labelled application forms and College of Health Sciences web material advertise a Rustenburg campus.

Public information does not conclusively establish how institutional identities and accreditation arrangements relate across campuses.

ACTION: Rosetec management must confirm legal provider and accreditation for each Rustenburg offering before Sarah uses rustenburg_offered: approved.

DHET public guidance (Nov 2026 materials): N1–N3 phased out — private colleges no longer permitted to offer N1–N3; N4–N6 and SETA programmes have distinct registration/accreditation arrangements. Verify each engineering N-level before enrolment advice.`,
    }),

    doc({
        recordId: "ROSTEC-CAM-001",
        collection: "campuses",
        title: "Rustenburg campus — public contact draft",
        campus: "Rustenburg",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "Public campus directory + DHET delivery address (Jan 2026)",
        owner: "Rustenburg campus administration",
        content: `Pilot campus: Rustenburg, North West, South Africa.
Primary website (tenant): https://www.rostec.edu.za/

Publicly indexed address:
Cnr OR Tambo Drive and Steen Street, Rustenburg.

DHET Rustenburg delivery address (Jan 2026):
Cnr Steen and O R Tambo Street, Rustenburg, 0299; examination centre number 0999992909.

Publicly listed telephone: 014 594 2243.
Additional published contacts: 073 435 9127; 065 913 3751 (campus directory — confirm current use).

Source: Rosetec campus directory / College of Health Sciences listings.

CONFIRM WITH COLLEGE before treating address, phones, email, hours or campus name as guaranteed current for official student communications.`,
    }),

    doc({
        recordId: "ROSTEC-CAM-002",
        collection: "campuses",
        title: "Rustenburg — programmes delivered (status)",
        campus: "Rustenburg",
        verification: V.PROVISIONAL_PUBLISHED,
        source: "ROSTEC-PRG-RUST-001 + DHET register review",
        owner: "Rustenburg academic administration",
        content: `rustenburg_offered: provisional_published_online

Provisional programme choices are captured from the Rustenburg-labelled online registration form (see ROSTEC-PRG-RUST-001). This is NOT approval that every option is currently running, has places, or holds current accreditation.

Management must confirm legal provider and accreditation per qualification before rustenburg_offered: approved.`,
    }),

    doc({
        recordId: "ROSTEC-PRG-001",
        collection: "programmes",
        title: "Programme areas (institution-level overview)",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "Public Rosetec marketing / web",
        owner: "Rosetec academic planning",
        content: `Public material describes offerings across areas including:
• Engineering Studies
• Business Studies
• Information Technology
• Vocational Studies
• Health Sciences
• Community and social support training

This is not a Rustenburg intake list. Direct applicants to verified Rustenburg catalogue when available.`,
    }),

    doc({
        recordId: "ROSTEC-PRG-002",
        collection: "programmes",
        title: "Health Sciences — publicly advertised (institution)",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "rostechealth.co.za — Rosetec College of Health Sciences",
        owner: "Health Sciences division",
        programme: "Health Sciences (brand)",
        content: `ENTITY: Rosetec College of Health Sciences (distinct from Rostec Technical FET College for regulatory and campus questions).

Publicly advertised programmes include:
• Community Health Work — Levels 2–4
• Social Auxiliary Work — Level 4
• Victim Empowerment & Support — Level 4
• Counselling — Level 4
• Child & Youth Care Work — Level 4
• Public Awareness Promotions of Dread Disease & HIV/AIDS — Level 4

rustenburg_offered: NOT VERIFIED — availability at Rustenburg must be confirmed by college before Sarah recommends any of these at Rustenburg.`,
    }),

    doc({
        recordId: "ROSTEC-PRG-003",
        collection: "programmes",
        title: "DHET register — national qualification list",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "DHET Register of Private Colleges, 5 Jan 2026 — Rostec Technical FET College",
        owner: "Rosetec compliance",
        content: `Qualifications listed on the register for Rostec Technical FET College (national register column) include National Certificates (Vocational) in:
• Marketing
• IT and Computer Science
• Office Administration
• Safety in Society
• Electrical Infrastructure
• Finance, Economics and Accounting

These are register listings — NOT automatic proof of Rustenburg delivery. Cross-check rustenburg_offered on each programme record before advising Rustenburg applicants.`,
    }),

    doc({
        recordId: "ROSTEC-PRG-004",
        collection: "programmes",
        title: "Required fields per programme record",
        verification: V.SYSTEM_REFERENCE,
        source: "ROSTEC KB architecture",
        owner: "ZiricAI + Rosetec academic admin",
        content: `Each approved programme record must include: official name; qualification title and type; NQF level (verified); description; subjects/modules; entry requirements; duration; study mode; campus availability; practical/placement requirements; assessment structure; accreditation info; approved career pathways; fees; application availability; intake dates; rustenburg_offered (approved | pending | no).`,
    }),

    doc({
        recordId: "ROSTEC-ADM-001",
        collection: "admissions",
        title: "General application procedure (public Health Sciences description)",
        campus: "All campuses — confirm Rustenburg steps",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "rostechealth.co.za admissions",
        owner: "Rosetec Admissions",
        content: `Published process (Health Sciences material — verify per campus/programme):
1. Contact the relevant campus for an admissions consultation.
2. Discuss requirements and suitable programme.
3. Complete and submit application.
4. Pay applicable non-refundable application fee (amount not verified for Rustenburg).
5. Submit supporting documents.
6. Attend mandatory new-student orientation.

Sarah may guide online draft/submit in ZiricAI but cannot approve registration.`,
    }),

    doc({
        recordId: "ROSTEC-ADM-002",
        collection: "admissions",
        title: "Supporting documents — NQF Level 4 Health Sciences (published)",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "rostechealth.co.za",
        owner: "Rosetec Admissions",
        programme: "Specified NQF L4 Health Sciences",
        content: `Published documentation for specified NQF Level 4 Health Sciences admissions includes:
• Completed registration form
• Certified student ID or passport
• Certified parent, guardian or sponsor ID/passport
• Proof of residence (student and sponsor if different)
• Two student ID photographs
• Two A4 reams of paper

Complete requirements within two months of application (published). Some programmes may need additional documents.

Applicants must confirm the checklist for their chosen programme and Rustenburg intake.`,
    }),

    doc({
        recordId: "ROSTEC-ADM-003",
        collection: "admissions",
        title: "Admission eligibility — published NQF Level 4 examples",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "rostechealth.co.za",
        owner: "Rosetec Admissions",
        content: `Published Health Sciences NQF Level 4 eligibility includes one of:
• Passed Matric
• Successfully completed Technical Matric N3
• Transfer from another college/tertiary institution in good standing

Lower-level courses for applicants without Matric are also described for certain Health Sciences pathways.

Do not apply these rules to every Rosetec qualification without programme-specific confirmation.`,
    }),

    doc({
        recordId: "ROSTEC-ADM-004",
        collection: "admissions",
        title: "Transfer students and credit evaluation",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "rostechealth.co.za",
        owner: "Rosetec Admissions",
        content: `Transfer applicants may submit academic transcripts from accredited institutions for credit evaluation. An educational adviser reviews prior study. Credit transfer is subject to official college assessment — Sarah cannot pre-approve credits.`,
    }),

    doc({
        recordId: "ROSTEC-ADM-005",
        collection: "admissions",
        title: "Application status workflow (ZiricAI + college)",
        verification: V.SYSTEM_REFERENCE,
        source: "ROSTEC-02 college applications",
        owner: "Rosetec Admissions",
        content: `Statuses: Application Started → Submitted → Under Review → Additional Information Required → Awaiting Admission Decision → Accepted / Declined → Enrolment Pending → Registered.

Sarah assists with drafts and questions; only authorised staff move decisions and registration.`,
    }),

    doc({
        recordId: "ROSTEC-FEE-001",
        collection: "fees",
        title: "Fees policy — no verified Rustenburg amounts",
        campus: "Rustenburg",
        verification: V.PENDING_COLLEGE_SUPPLY,
        source: "College fee schedule not yet loaded",
        owner: "Rosetec Finance",
        content: `Application fee is described in public Health Sciences admissions as non-refundable. Rustenburg monetary amounts are NOT loaded.

Categories to configure when official schedule supplied: application; registration; admission; tuition; instalments; examination; practical; materials; portfolio/admin; certificate; programme-specific charges.

Do not quote third-party or other-campus 2026 fee schedules (e.g. Johannesburg) as Rustenburg prices.`,
    }),

    doc({
        recordId: "ROSTEC-FEE-002",
        collection: "fees",
        title: "Fee enquiry — approved Sarah response",
        campus: "Rustenburg",
        type: "faq",
        verification: V.INSTITUTION_APPROVED,
        source: "ROSTEC programme — pending Rosetec finance sign-off on wording",
        owner: "Rosetec Finance",
        content: `When asked how much registration or application costs and no verified Rustenburg fee schedule is in the Knowledge Centre:

"Registration and application fees depend on your programme and the college's current approved fee schedule. I don't have a verified fee amount for the Rustenburg campus right now. Please contact the Rustenburg admissions office on 014 594 2243 to confirm the current amount before you pay."

Distinguish application fee, registration fee, admission fee and tuition.

If ROSTEC-FEE-RUST-001 provisional figures exist, you may mention they appear on the Rustenburg online form but MUST say admissions must confirm the current amount before payment.`,
    }),

    doc({
        recordId: "ROSTEC-PRG-RUST-001",
        collection: "programmes",
        title: "Rustenburg application form — field of study (provisional)",
        campus: "Rustenburg",
        verification: V.PROVISIONAL_PUBLISHED,
        source: "Online registration form labelled Rostec College – Rustenburg Campus (Jotform)",
        owner: "Rustenburg admissions / academic planning",
        content: `Source: Online registration form labelled Rostec College – Rustenburg Campus (Jotform). rustenburg_offered: provisional_published_online

QUALIFICATION: Campus-labelled form choices — useful evidence of advertised options; NOT proof of current intake, places, or accreditation per qualification.

REGULATORY (DHET / ROSTEC-REG-001): November 2026 register materials note N1–N3 phased out for private colleges; N4–N6 and SETA programmes have distinct registration/accreditation. Verify each programme before enrolment advice — especially Engineering N1–N3.

**Engineering Studies** (form lists N1–N6 where shown):
- Electrical (Heavy-duty & Light Current) N1–N6
- Boilermaker N1–N6
- Mechanical (Motor & Diesel) N1–N6
- Fitting and Turning N1–N6
- Civil Engineering N1–N6
- Chemical Engineering N1–N6
- Water and Waste-water Treatment

**Business Studies** (N4–N6 on form):
- Educare; Hospitality & Catering; Medical Secretary; Clothing Production; Business Management; Financial Management; Human Resources; Marketing Management; Management Assistance; Public Management; Public Relations; Travel & Tourism; Sound Engineering

**School of Health Science**:
- Social Auxiliary Level 4; Community Health Work Level 4

**National Certificate**:
- End-user Computing; IT Technical Support; IT System Development; Safety in Society; Tactical Road Traffic Operations

**Short Courses**:
- Microsoft Office; Pastel; Call Centre Training; Bookkeeping

**Other**:
- Matric Rewrite/Upgrade with subject selection

Sarah: after provisional disclaimer, reproduce the full category lists above in Markdown bullets — do not summarise away course names.`,
    }),

    doc({
        recordId: "ROSTEC-FEE-RUST-001",
        collection: "fees",
        title: "Rustenburg online form — published fee tables (provisional)",
        campus: "Rustenburg",
        verification: V.PROVISIONAL_PUBLISHED,
        source: "Rustenburg-labelled online registration form (Jotform)",
        owner: "Rosetec Finance",
        content: `Source: Rustenburg-labelled online registration form (Jotform). billing_use: FORBIDDEN until institution_approved

Confirm current validity with admissions before quoting amounts or accepting payment.

**Fee schedule by programme category** (Registration / Admission / Tuition):
- Business Studies — R300 / R1,500 / R800 × 11 months
- Engineering Studies — R300 / R1,500 / R800 × 11 months
- National Certificate — R300 / R1,800 / R1,200 × 12 months
- Amended Senior Certificate — 1 subject — R500 / R1,000 / R500 × 6 months
- Amended Senior Certificate — 2+ subjects — R500 / R1,000 / R900 × 6 months
- Health — R500 / R3,000 / R1,500 × 12 months

**Subject-count table** (Matric-related on form):
- 1 subject — R500 / R500 / R300 × 12 months
- 2 subjects — R500 / R500 / R600 × 12 months
- 3 subjects — R500 / R800 / R700 × 12 months
- 4+ subjects — R500 / R1,000 / R800 × 12 months

**Payment terms on form** (confirm official policy with admissions):
- Registration and admission fees are non-refundable and payable upfront.
- Tuition refunds are subject to the stated cancellation conditions.
- Outstanding fees may affect access to final examinations or assessments.
- External SETA assessment fees may not be included in tuition.
- International applicants: proof of funds; 50% annual-fee deposit stated on form.

Sarah: present both tables in full with Markdown bullets after "provisional — confirm before paying". Never generate payment links or invoices from this record.`,
    }),

    doc({
        recordId: "ROSTEC-ADM-RUST-001",
        collection: "admissions",
        title: "Rustenburg admissions checklist (provisional)",
        campus: "Rustenburg",
        verification: V.PROVISIONAL_PUBLISHED,
        source: "rostechealth.co.za admissions + Rustenburg Jotform",
        owner: "Rosetec Admissions",
        content: `General (published): Contact an enrolment adviser first; discuss requirements and programme fit; complete application; pay non-refundable application fee (amount not on admissions page — confirm); submit documents; attend mandatory new-student orientation where required.

NQF Level 4 (Health Sciences admissions page — verify per programme):
Academic: Passed Matric OR Technical Matric N3 OR transfer in good standing from accredited institution.

Documents (published NQF L4 list):
Completed registration form; two student ID photos; certified student ID/passport; certified parent/guardian/sponsor ID/passport; proof of residence (student and sponsor if different); two A4 Typek reams. Complete within two months of application. Additional docs per programme possible.

Lower levels: Published material describes courses for applicants without Matric (Levels 1–3) — confirm eligibility per programme.

Rustenburg form captures: personal details; parent/relative; previous school; district; nationality; contacts; disability/health disclosure; programme choices; preferred enrolment year; study mode; uploads for ID and prior qualifications.

Sarah checklist by applicant type (all require programme-specific confirmation):
• First-time — adviser contact + standard documents.
• Without Matric — ask admissions about lower-level pathways; do not promise placement.
• NQF Level 4 — matric/N3/transfer rules above.
• Transfer — transcripts for credit evaluation; no Sarah credit approval.
• International — follow form funds/deposit rules; confirm with admissions.
• Under 18 — guardian IDs, consent and POPIA-sensitive handling; escalate to staff.`,
    }),

    doc({
        recordId: "ROSTEC-ATT-RUST-001",
        collection: "attendance",
        title: "Registration terms touching attendance (incomplete policy)",
        campus: "Rustenburg",
        verification: V.PROVISIONAL_PUBLISHED,
        source: "Rustenburg online registration form — terms only",
        owner: "Rustenburg academic administration",
        content: `policy_completeness: INCOMPLETE — official attendance policy still required.

From registration/payment terms on Rustenburg-labelled form (not a full attendance policy):
• Failure to attend lectures does not automatically reduce fees.
• Students remain liable for missed lessons.
• College may restrict assessment entry where minimum contractual requirements not met.
• Students must satisfy requirements before final examinations.
• College rules and regulations apply to registered students.

NOT ESTABLISHED (do not invent): minimum attendance %; late-coming thresholds; escalation rules; how to report absence; excused absence documentation; lecturer recording/correction procedures; consequences after repeated absence.

Sarah: cite only the above contractual points when relevant; use app late/absence reports for operational pilot; refer policy questions to campus administration until ROSTEC-ATT-001 is replaced with approved policy.`,
    }),

    doc({
        recordId: "ROSTEC-ACD-001",
        collection: "academic",
        title: "Academic information — pending college records",
        verification: V.PENDING_COLLEGE_SUPPLY,
        source: "Awaiting academic calendar and catalogue",
        owner: "Rustenburg academic administration",
        content: `Future content: academic calendar; intakes; programme structures; modules; class allocations; timetables; assessment and examination schedules; progression; practical placement.

Live student timetables come from authorised APIs when linked — not from this article.`,
    }),

    doc({
        recordId: "ROSTEC-SRV-001",
        collection: "student_services",
        title: "Student services — pending directory",
        verification: V.PENDING_COLLEGE_SUPPLY,
        source: "Awaiting Rosetec service procedures",
        owner: "Student support",
        content: `Topics to populate: orientation; registration assistance; academic enquiries; support; administration; study resources; communications; document requests; complaints; referrals.

All procedures and contacts require Rosetec confirmation.`,
    }),

    doc({
        recordId: "ROSTEC-ATT-001",
        collection: "attendance",
        title: "Attendance — policy placeholder and Sarah role",
        verification: V.PENDING_COLLEGE_SUPPLY,
        source: "ROSTEC-04 + awaiting attendance policy",
        owner: "Rustenburg academic administration",
        content: `Load approved policy for: requirements; late-coming; absenteeism; documentation; excused/unexcused; corrections; lecturer responsibilities; consequences.

Sarah: explain rules when loaded; help students submit late/absence reports in the app. Only authorised staff set official attendance. Do not invent percentages or disciplinary thresholds.`,
    }),

    doc({
        recordId: "ROSTEC-ASM-001",
        collection: "assessments",
        title: "Assessments and results — pending policy",
        verification: V.PENDING_COLLEGE_SUPPLY,
        source: "Awaiting assessment/exam policy",
        owner: "Examinations / academic admin",
        content: `Future: assignments; examinations; practicals; timetables; results publication; supplementary rules; progression; transcripts.

Official results only from authorised records — Sarah does not calculate or publish official marks.`,
    }),

    doc({
        recordId: "ROSTEC-POL-001",
        collection: "policies",
        title: "Student policies — awaiting handbook",
        verification: V.PENDING_COLLEGE_SUPPLY,
        source: "Awaiting Rosetec policy pack",
        owner: "Rosetec management",
        content: `Required documents: student handbook; code of conduct; attendance; assessment; examination; discipline; appeals; privacy; fees; campus rules; health and safety; work placement.

Sarah must cite policy version when answering.`,
    }),

    doc({
        recordId: "ROSTEC-CON-001",
        collection: "contacts",
        title: "Rustenburg public telephone",
        campus: "Rustenburg",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "Public campus directory",
        owner: "Rustenburg campus",
        content: `Rustenburg campus directory (published online — confirm before official use):
• 014 594 2243
• 073 435 9127
• 065 913 3751

Official departmental directory (admissions, finance, lecturers) not yet loaded. Use main line until Rosetec supplies verified routing.`,
    }),

    doc({
        recordId: "ROSTEC-FAQ-001",
        collection: "faq",
        title: "Where is the Rustenburg campus?",
        type: "faq",
        campus: "Rustenburg",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "Public sources",
        content: `Public information lists Cnr OR Tambo Drive and Steen Street, Rustenburg. Confirm the current address with the college before travelling.`,
    }),

    doc({
        recordId: "ROSTEC-FAQ-002",
        collection: "faq",
        title: "What programmes does Rosetec offer at Rustenburg?",
        type: "faq",
        campus: "Rustenburg",
        verification: V.PENDING_COLLEGE_SUPPLY,
        source: "KB programme catalogue",
        content: `A provisional Rustenburg list is in ROSTEC-PRG-RUST-001 (from the Rustenburg application form). Sarah must explain these are advertised choices pending college confirmation of current offering, accreditation and space — not a guaranteed catalogue. DHET register questions: see ROSTEC-REG-001.`,
    }),

    doc({
        recordId: "ROSTEC-FAQ-003",
        collection: "faq",
        title: "How do I apply?",
        type: "faq",
        verification: V.PUBLIC_SOURCE_UNVERIFIED,
        source: "Admissions collection",
        content: `Contact the campus for consultation, complete the application, submit documents and pay any required non-refundable application fee per college rules. You can also start a draft application via Sarah on Discover when signed in.`,
    }),

    doc({
        recordId: "ROSTEC-FAQ-004",
        collection: "faq",
        title: "Can Sarah register me as a student?",
        type: "faq",
        verification: V.INSTITUTION_APPROVED,
        source: "ROSTEC governance",
        content: `Sarah guides you through application and can help link your profile after official registration. The college must review and approve your application before you become a registered student.`,
    }),

    doc({
        recordId: "ROSTEC-FAQ-005",
        collection: "faq",
        title: "Can Sarah report my absence or lateness?",
        type: "faq",
        verification: V.INSTITUTION_APPROVED,
        source: "ROSTEC-04 attendance",
        content: `Yes — linked students can submit a late or absence report in My College. That is not an official attendance mark until college staff review and update the official record.`,
    }),
];