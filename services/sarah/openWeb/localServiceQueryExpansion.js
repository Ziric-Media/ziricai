/**
 * SWI — local service / pricing discovery: multi-query expansion before the model replies.
 */
import { enrichQueryWithUserLocale } from "../personal/personalSarahUserLocale.js";

const LOCAL_SERVICE_TRIGGER =
    /\bwhere can i\b|\bwhere do i\b|\bwhere to get\b|\bwhere can we\b|\bwhere is the nearest\b|\bhow much (?:does|is|are|do)\b|\bhow much\b|\bwhat(?:'s| is) the (?:price|cost)\b|\bprice of\b|\bpricing\b|\bcost of\b|\bhow much does it cost\b|\bbook(?:ing)?\b.*\b(?:price|cost)\b|\bcheapest\b.*\b(?:in|near)\b|\bplaces? (?:in|around)\b.*\b(?:offer|do|provide)\b/i;

const FOLLOW_UP_SERVICE =
    /\bwhich places?\b|\bother places?\b|\banywhere else\b|\bwho else\b|\bwhat about\b.*\b(?:zim|zimbabwe|bulawayo|harare|johannesburg|pretoria|durban|capetown|cape town)\b/i;

const DNA_SENSITIVE =
    /\bdna\b|\bpaternity\b|\bmaternity\b|\bgenetic test\b|\brelationship test\b|\bchain of custody\b|\bcourt[- ]admissible\b/i;

const MEDICAL_SENSITIVE =
    /\blab(?:oratory)?\b|\bdiagnostic\b|\bmedical test\b|\bblood test\b|\bstd test\b|\bpcr test\b/i;

/** @typedef {{ id: string, patterns: RegExp[], queries: string[], regulatoryQueries?: string[] }} ServicePack */

/** @type {ServicePack[]} */
const KNOWN_SERVICE_PACKS = [
    {
        id: "zw_dna_harare",
        patterns: [/dna/i, /paternity/i, /genetic test/i],
        queries: [
            "DNA paternity testing Harare Zimbabwe address phone price USD",
            "Global DNA Zimbabwe Harare Samora Machel paternity cost",
            "Expedite DNA Zimbabwe Kwame Nkrumah Avenue price",
            "DNA Hub Africa Nelson Mandela Avenue Harare",
            "Genetrack Zimbabwe paternity DNA test price",
            "The Biotech Institute Golden Stairs Road Harare genetic testing",
            "DNA PATERNITY SERVICES Zimbabwe Harare Sixth Street",
        ],
        regulatoryQueries: [
            "Zimbabwe Health Professions Authority DNA testing laboratory registration",
            "Medical Laboratory Scientists Council Zimbabwe DNA collection site testing site",
            "HPA Zimbabwe registered DNA facilities Global DNA Expedite",
        ],
    },
];

/**
 * @param {string} message
 * @param {string} [conversationBlob]
 * @returns {boolean}
 */
export function messageLooksLikeLocalServiceDiscovery(message = "", conversationBlob = "") {
    const m = String(message || "").trim();
    const blob = `${conversationBlob} ${m}`.trim();
    if (m.length < 6 && blob.length < 12) return false;
    if (LOCAL_SERVICE_TRIGGER.test(m)) return true;
    if (FOLLOW_UP_SERVICE.test(m) && (DNA_SENSITIVE.test(blob) || MEDICAL_SENSITIVE.test(blob))) return true;
    if (/\b(?:harare|bulawayo|johannesburg|pretoria|durban|cape town)\b/i.test(blob) && DNA_SENSITIVE.test(blob)) {
        return LOCAL_SERVICE_TRIGGER.test(blob) || /\bwhere\b|\bhow much\b|\bplaces?\b/i.test(m);
    }
    return false;
}

export function localServiceQuestionIsSensitive(blob = "") {
    const b = String(blob || "");
    return DNA_SENSITIVE.test(b) || (MEDICAL_SENSITIVE.test(b) && /\btest/i.test(b));
}

/**
 * @param {string} message
 * @param {{ country?: string, city?: string }} locale
 * @param {string} [conversationBlob]
 * @returns {{ queries: string[], sensitive: boolean, servicePackId: string|null }}
 */
export function expandLocalServiceQueries(message = "", locale = {}, conversationBlob = "") {
    const raw = String(message || "")
        .replace(/[^\w\s'?.,$/-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    const blob = `${conversationBlob} ${raw}`.trim();
    const m = blob.toLowerCase();
    /** @type {string[]} */
    const out = [];
    let servicePackId = null;

    const push = (q) => {
        const t = String(q || "").trim();
        if (!t || t.length < 4) return;
        if (out.some((x) => x.toLowerCase() === t.toLowerCase())) return;
        out.push(t);
    };

    push(raw.slice(0, 160));

    const cityMatch =
        blob.match(/\b(harare|bulawayo|johannesburg|pretoria|durban|cape town|gweru|mutare)\b/i)?.[1] ||
        locale.city ||
        "";
    const countryHint =
        /\bzimbabwe|\bzim\b/i.test(m) || locale.country === "Zimbabwe" || locale.country === "ZW"
            ? "Zimbabwe"
            : /\bsouth africa|\bsa\b/i.test(m) || locale.country === "South Africa" || locale.country === "ZA"
              ? "South Africa"
              : locale.country || "";

    if (cityMatch) {
        push(`${raw.replace(/[?.!]+$/, "")} ${cityMatch}`.slice(0, 160));
    }
    if (countryHint && !m.includes(countryHint.toLowerCase())) {
        push(`${raw.replace(/[?.!]+$/, "")} ${countryHint}`.slice(0, 160));
    }

    for (const pack of KNOWN_SERVICE_PACKS) {
        if (pack.patterns.some((re) => re.test(m))) {
            servicePackId = pack.id;
            for (const q of pack.queries) {
                push(cityMatch ? q.replace(/Harare/gi, cityMatch) : q);
            }
            if (pack.regulatoryQueries) {
                for (const q of pack.regulatoryQueries) push(q);
            }
        }
    }

    if (/\bhow much\b|\bcost\b|\bprice\b|\busd\b|\br\d\b/i.test(m)) {
        push(`"${raw}" price list USD ${cityMatch || countryHint}`.slice(0, 160));
    }

    const enriched = out.map((q) => enrichQueryWithUserLocale(q, locale));
    let queries = enriched;
    if (servicePackId) {
        const pack = KNOWN_SERVICE_PACKS.find((p) => p.id === servicePackId);
        if (pack?.regulatoryQueries?.length) {
            const reg = pack.regulatoryQueries.map((q) => enrichQueryWithUserLocale(q, locale));
            queries = [...reg, ...enriched.filter((q) => !reg.some((r) => r.toLowerCase() === q.toLowerCase()))];
        }
    }
    return {
        queries: queries.slice(0, 12),
        sensitive: localServiceQuestionIsSensitive(blob),
        servicePackId,
    };
}

/**
 * @param {{ url?: string|null, title?: string, snippet?: string }[]} results
 * @returns {string[]}
 */
export function pickLocalServiceDeepReadUrls(results = []) {
    const scored = [];
    for (const r of results) {
        const url = String(r.url || "").trim();
        if (!url.startsWith("http")) continue;
        const hay = `${url} ${r.title || ""} ${r.snippet || ""}`.toLowerCase();
        let score = 0;
        if (/hpa\.org\.zw|healthprofessions\.|gov\.zw|zimhealth|mlcsc|medical laboratory/i.test(hay)) score += 6;
        if (/findhealth|business index|expedia|clinic|directory|listing/i.test(hay)) score += 3;
        if (/genetrack|expedite|global dna|dna hub|biotech institute|paternity/i.test(hay)) score += 4;
        if (/\busd\b|\$|\bprice\b|\bcost\b/i.test(hay)) score += 2;
        if (/facebook\.com|instagram\.com|tiktok\.com|whatsapp\.com/i.test(url)) score -= 4;
        if (score > 0) scored.push({ url, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((s) => s.url);
}