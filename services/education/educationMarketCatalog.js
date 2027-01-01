/**
 * SL-03 — curriculum and grade labels by consumer market (country).
 */
import { normalizeCountryCode, countryNameForCode } from "../users/consumerMarketContext.js";

/** @typedef {'primary'|'secondary'|'college'|'university'} EducationLevel */

export const EDUCATION_LEVEL_LABELS = Object.freeze({
    primary: "Primary school",
    secondary: "High school",
    college: "College / TVET",
    university: "University",
});

/** @type {Record<string, { defaultCurriculumId: string, label: string, levels: EducationLevel[] }>} */
const MARKET_EDUCATION = {
    ZA: {
        defaultCurriculumId: "caps-za-2024",
        label: "CAPS (South Africa)",
        levels: ["primary", "secondary", "college", "university"],
    },
    ZW: {
        defaultCurriculumId: "zimsec-zw-2024",
        label: "ZIMSEC (Zimbabwe)",
        levels: ["primary", "secondary", "college"],
    },
    IN: {
        defaultCurriculumId: "cbse-in-2024",
        label: "CBSE / NCERT (India)",
        levels: ["primary", "secondary", "college", "university"],
    },
    NG: {
        defaultCurriculumId: "waec-ng-2024",
        label: "Nigerian curriculum (WAEC / NECO)",
        levels: ["primary", "secondary", "college", "university"],
    },
    KE: {
        defaultCurriculumId: "cbc-ke-2024",
        label: "CBC (Kenya)",
        levels: ["primary", "secondary", "college", "university"],
    },
    GB: {
        defaultCurriculumId: "gcse-uk-2024",
        label: "UK National Curriculum (GCSE / A-Level)",
        levels: ["primary", "secondary", "college", "university"],
    },
    US: {
        defaultCurriculumId: "common-core-us-2024",
        label: "US Common Core / state standards",
        levels: ["primary", "secondary", "college", "university"],
    },
    AE: {
        defaultCurriculumId: "moe-ae-2024",
        label: "UAE MoE curriculum",
        levels: ["primary", "secondary", "college", "university"],
    },
    SG: {
        defaultCurriculumId: "moe-sg-2024",
        label: "Singapore MOE syllabus",
        levels: ["primary", "secondary", "college", "university"],
    },
    MY: {
        defaultCurriculumId: "kssr-my-2024",
        label: "KSSR / KSSM (Malaysia)",
        levels: ["primary", "secondary", "college", "university"],
    },
    AU: {
        defaultCurriculumId: "acara-au-2024",
        label: "Australian Curriculum (ACARA)",
        levels: ["primary", "secondary", "college", "university"],
    },
    CA: {
        defaultCurriculumId: "provincial-ca-2024",
        label: "Canadian provincial curricula",
        levels: ["primary", "secondary", "college", "university"],
    },
    CN: {
        defaultCurriculumId: "moe-cn-2024",
        label: "China national curriculum",
        levels: ["primary", "secondary", "college", "university"],
    },
};

const DEFAULT_MARKET = MARKET_EDUCATION.ZA;

/**
 * @param {string|null|undefined} countryCode
 */
export function educationMarketForCountry(countryCode) {
    const code = normalizeCountryCode(countryCode) || "ZA";
    return MARKET_EDUCATION[code] || {
        defaultCurriculumId: `general-${code.toLowerCase()}-2024`,
        label: `${countryNameForCode(code) || code} schools & colleges`,
        levels: ["primary", "secondary", "college", "university"],
    };
}

export function defaultCurriculumIdForCountry(countryCode, educationLevel) {
    const m = educationMarketForCountry(countryCode);
    if (educationLevel === "university" && m.defaultCurriculumId.startsWith("caps")) {
        return m.defaultCurriculumId;
    }
    return m.defaultCurriculumId;
}

/**
 * @param {string|null|undefined} countryCode
 * @param {string|null|undefined} educationLevel
 */
export function gradeBandHintsForMarket(countryCode, educationLevel) {
    const level = String(educationLevel || "secondary").toLowerCase();
    const code = normalizeCountryCode(countryCode) || "ZA";
    if (level === "primary") {
        if (code === "US") return ["Grade K", "Grade 1–5"];
        if (code === "GB") return ["Year 1–6"];
        if (code === "IN") return ["Class 1–5"];
        return ["Grade R–7", "Key Stage 1–2"];
    }
    if (level === "college" || level === "university") {
        if (code === "ZA") return ["TVET N1–N6", "First year"];
        if (code === "GB") return ["Sixth form", "FE college"];
        if (code === "US") return ["Community college", "Undergrad"];
        return ["College year 1–2", "Diploma"];
    }
    if (code === "US") return ["Grade 6–12"];
    if (code === "GB") return ["Year 7–13", "GCSE", "A-Level"];
    if (code === "IN") return ["Class 6–12", "JEE / NEET prep"];
    if (code === "NG") return ["JSS 1–3", "SSS 1–3"];
    if (code === "KE") return ["Junior secondary", "Senior secondary"];
    return ["Grade 8–12", "Matric", "IGCSE"];
}

export function formatEducationLevelLabel(level) {
    return EDUCATION_LEVEL_LABELS[String(level || "").toLowerCase()] || "Learning";
}

/**
 * @param {string|null|undefined} countryCode
 * @param {string|null|undefined} educationLevel
 */
export function gradeBandsForEducationLevel(countryCode, educationLevel) {
    return gradeBandHintsForMarket(countryCode, educationLevel);
}

/**
 * Options for Sarah Learning profile UI and APIs.
 * @param {string|null|undefined} countryCode
 */
export function getEducationMarketOptions(countryCode) {
    const market = normalizeCountryCode(countryCode) || "ZA";
    const edu = educationMarketForCountry(market);
    const levels = (edu.levels || ["primary", "secondary", "college", "university"]).map((id) => ({
        id,
        label: formatEducationLevelLabel(id),
        gradeBands: gradeBandsForEducationLevel(market, id),
    }));
    return {
        marketCountry: market,
        marketName: countryNameForCode(market) || market,
        defaultCurriculumId: edu.defaultCurriculumId,
        curriculumLabel: edu.label,
        levels,
        curricula: edu.defaultCurriculumId
            ? [{ curriculumId: edu.defaultCurriculumId, label: edu.label }]
            : [],
    };
}