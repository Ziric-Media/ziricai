/**
 * PSI-06 — specialist domains (medical, legal, financial) with jurisdiction + safety.
 */

const JURISDICTION_HINTS = {
    ZW: "Zimbabwe",
    ZIMBABWE: "Zimbabwe",
    ZA: "South Africa",
    "SOUTH AFRICA": "South Africa",
    GB: "United Kingdom",
    UK: "United Kingdom",
};

function jurisdictionLabel(country) {
    const key = String(country || "").trim().toUpperCase();
    return JURISDICTION_HINTS[key] || (country ? String(country) : "the user's country in profile");
}

/**
 * @param {string} text
 * @returns {"legal"|"medical"|"financial"|null}
 */
export function detectSpecialistDomain(text) {
    const t = String(text || "").toLowerCase();
    if (!t) return null;
    if (/\b(lawyer|attorney|legal|court|contract|lease|landlord|tenant|litigat|statute|summons|deed|will\s+and\s+testament)\b/.test(t)) {
        return "legal";
    }
    if (/\b(doctor|physician|medical|diagnos|symptom|prescri|medication|hospital|clinic|blood pressure|diabetes|pregnanc)\b/.test(t)) {
        return "medical";
    }
    if (/\b(financial|investment|tax|mortgage|loan|interest rate|insurance|pension|credit score|debt)\b/.test(t)) {
        return "financial";
    }
    return null;
}

/**
 * @param {"legal"|"medical"|"financial"} domain
 * @param {{ country?: string, city?: string }} ctx
 */
export function buildSpecialistGuidanceBlock(domain, ctx = {}) {
    const jurisdiction = jurisdictionLabel(ctx.country);
    const city = ctx.city ? ` (${ctx.city})` : "";
    const common = `Specialist assistance mode (${domain}) — PSI-06:
- Default jurisdiction lens: ${jurisdiction}${city}. Say when rules may differ elsewhere; prefer searchOpenWeb + official sources for current law/regulation.
- Be genuinely useful: explain concepts, documents, typical steps, questions to ask a professional, and how to prepare — not a one-line disclaimer only.
- Never claim to be a licensed ${domain === "legal" ? "attorney" : domain === "medical" ? "doctor" : "financial adviser"} or to provide personalised ${domain} advice replacing a professional.
- Encourage urgent professional care for emergencies (${domain === "medical" ? "chest pain, severe bleeding, suicidal crisis — emergency services first" : "imminent court deadlines — lawyer urgently"}).
- Structure longer answers: situation framing → options → risks → next steps → what to bring to a consultation.`;

    if (domain === "legal") {
        return `${common}
- Use searchOpenWeb for recent legislation or court procedure when specifics matter; cite source titles in chat (no raw URLs in voice-style replies per voice rules).`;
    }
    if (domain === "medical") {
        return `${common}
- Educational only; no diagnosis from symptoms alone; list red-flag symptoms that need immediate care.`;
    }
    return `${common}
- Numbers and tax rules change — verify with a qualified adviser and official SARS/central bank style sources where relevant.`;
}

export const PSI_RESEARCH_RULES_BLOCK = `Research & citations (PSI-04):
- For factual or current-affairs claims: prefer searchMyKnowledge, searchOpenWeb, fetchSarahNewsHeadlines, or readOpenWebPage before guessing.
- Local **where / how much / who offers** questions require named providers, locations, contacts, and sourced prices when available — not generic “call around” advice when the web names businesses.
- Sensitive diagnostics (DNA, legal tests): cross-check regulator or accreditation sources when possible; label advertising vs verified laboratory status.
- When you used tools, end with a short **Sources** line (refs from tool output). Say when evidence is thin or conflicting.
- Distinguish platform world memory (recallWorldContext) from private My Knowledge — never mix them.`;