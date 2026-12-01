/**
 * Build a Knowledge Centre document with embedded metadata block (Sarah + portal).
 */

const COLLECTION_TO_CATEGORY = {
    about: "about",
    campuses: "campuses",
    programmes: "programmes",
    admissions: "admissions",
    fees: "fees",
    academic: "academic",
    student_services: "student_services",
    attendance: "attendance",
    assessments: "assessments",
    policies: "policies",
    contacts: "contacts",
    faq: "faq",
    governance: "governance",
};

/**
 * @param {object} p
 * @param {string} p.recordId e.g. ROSTEC-ADM-001
 * @param {string} p.collection collection id from ROSTEC_KB_COLLECTIONS
 * @param {string} p.title short title after record id
 * @param {string} p.content body text
 * @param {string} [p.type]
 * @param {string} [p.campus]
 * @param {string} [p.audience]
 * @param {string} [p.verification]
 * @param {string} [p.source]
 * @param {string} [p.owner]
 * @param {string} [p.programme]
 */
export function buildRostecKbDocument(p) {
    const slug = p.recordId.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    const meta = [
        `Record: ${p.recordId}`,
        `Collection: ${p.collection}`,
        `Campus: ${p.campus || "Institution-wide"}`,
        `Programme: ${p.programme || "N/A"}`,
        `Audience: ${p.audience || "Applicants, students, parents, staff"}`,
        `Verification: ${p.verification}`,
        `Source: ${p.source}`,
        `Effective date: Pending institutional confirmation (research draft)`,
        `Last reviewed: ${new Date().toISOString().slice(0, 10)}`,
        `Review due: Upon Rosetec 00B sign-off or fee/programme update`,
        `Responsible department: ${p.owner || "Pending Rosetec assignment"}`,
    ].join("\n");

    return {
        id: slug,
        title: `${p.recordId} — ${p.title}`,
        category: COLLECTION_TO_CATEGORY[p.collection] || p.collection,
        type: p.type || "reference",
        content: `--- METADATA ---\n${meta}\n--- END METADATA ---\n\n${p.content.trim()}`,
    };
}