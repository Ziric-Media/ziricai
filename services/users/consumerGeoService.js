/**
 * Infer consumer country/region for Sarah News and profile defaults.
 */
import { Country } from "country-state-city";

/** @type {Record<string, string>} ISO-3166 alpha-2 → Sarah News region id */
const COUNTRY_TO_PRIMARY_REGION = {
    ZA: "za",
    LS: "za",
    NA: "za",
    BW: "za",
    SZ: "za",
    ZW: "zw",
    ZM: "zw",
    MW: "zw",
    MZ: "africa",
    AO: "africa",
    NG: "africa",
    GH: "africa",
    KE: "africa",
    TZ: "africa",
    UG: "africa",
    ET: "africa",
    EG: "africa",
    MA: "africa",
    TN: "africa",
    SN: "africa",
    CI: "africa",
    CM: "africa",
    RW: "africa",
    IN: "world",
    PK: "world",
    BD: "world",
    LK: "world",
    US: "world",
    GB: "world",
    AU: "world",
    CA: "world",
    FR: "world",
    DE: "world",
};

/** @type {Record<string, string>} IANA timezone prefix hints */
const TZ_COUNTRY_HINTS = [
    { re: /^Africa\/(Johannesburg|Cape_Town|Pretoria)/i, code: "ZA", name: "South Africa" },
    { re: /^Africa\/(Harare|Maputo)/i, code: "ZW", name: "Zimbabwe" },
    { re: /^Africa\/(Lusaka|Blantyre)/i, code: "ZM", name: "Zambia" },
    { re: /^Africa\/(Lagos|Accra|Nairobi|Kampala|Addis_Ababa|Cairo|Casablanca)/i, code: "NG", name: "Nigeria" },
    { re: /^Asia\/(Kolkata|Calcutta)/i, code: "IN", name: "India" },
    { re: /^Europe\/(London|Dublin)/i, code: "GB", name: "United Kingdom" },
    { re: /^America\/(New_York|Chicago|Los_Angeles|Toronto)/i, code: "US", name: "United States" },
    { re: /^Australia\//i, code: "AU", name: "Australia" },
];

function countryNameForCode(code) {
    const c = String(code || "").trim().toUpperCase();
    if (!c) return null;
    return Country.getCountryByCode(c)?.name || null;
}

function normalizeCountryCode(raw) {
    const s = String(raw || "").trim();
    if (!s) return null;
    if (/^[a-z]{2}$/i.test(s)) return s.toUpperCase();
    const lower = s.toLowerCase();
    const all = Country.getAllCountries();
    const exact = all.find((c) => c.name.toLowerCase() === lower);
    if (exact) return exact.isoCode;
    if (/south africa/i.test(s)) return "ZA";
    if (/zimbabwe/i.test(s)) return "ZW";
    if (/zambia/i.test(s)) return "ZM";
    if (/nigeria/i.test(s)) return "NG";
    if (/india/i.test(s)) return "IN";
    if (/united states|usa/i.test(s)) return "US";
    if (/united kingdom|britain/i.test(s)) return "GB";
    return null;
}

function countryFromTimezone(timezone) {
    const tz = String(timezone || "").trim();
    if (!tz) return null;
    for (const row of TZ_COUNTRY_HINTS) {
        if (row.re.test(tz)) return { code: row.code, name: row.name, source: "timezone" };
    }
    return null;
}

function countryFromLocale(locale) {
    const loc = String(locale || "").trim();
    const m = loc.match(/[-_]([a-z]{2})$/i);
    if (!m) return null;
    const code = m[1].toUpperCase();
    if (code === "EN") return null;
    const name = countryNameForCode(code) || code;
    return { code, name, source: "locale" };
}

/**
 * @param {{ country?: string, timezone?: string, locale?: string }} hints
 */
export function inferConsumerCountry(hints = {}) {
    const existing = normalizeCountryCode(hints.countryCode || hints.country);
    if (existing) {
        return {
            code: existing,
            name: countryNameForCode(existing) || hints.country || existing,
            source: "profile",
        };
    }
    const fromTz = countryFromTimezone(hints.timezone);
    if (fromTz) return fromTz;
    const fromLoc = countryFromLocale(hints.locale);
    if (fromLoc) return fromLoc;
    return { code: null, name: null, source: "unknown" };
}

/**
 * @param {string|null|undefined} countryCode
 * @returns {string[]}
 */
export function sarahNewsRegionsForCountryCode(countryCode) {
    const code = normalizeCountryCode(countryCode);
    const primary = code ? COUNTRY_TO_PRIMARY_REGION[code] : null;
    const regions = [];
    if (primary === "za") regions.push("za", "africa", "world");
    else if (primary === "zw") regions.push("zw", "africa", "world");
    else if (primary === "africa") regions.push("africa", "world");
    else regions.push("world", "africa");
    return [...new Set(regions)];
}

/**
 * @param {string} name
 */
export function countryDisplayNameForCode(code) {
    const c = normalizeCountryCode(code);
    if (!c) return null;
    return countryNameForCode(c);
}