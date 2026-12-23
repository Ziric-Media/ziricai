/**
 * Infer consumer country/region for Sarah News and profile defaults.
 */
import {
    countryNameForCode,
    normalizeCountryCode,
    sarahNewsRegionsForCountryCode as regionsForMarket,
} from "./consumerMarketContext.js";

export { normalizeCountryCode, countryNameForCode };

/** @type {Record<string, string>} IANA timezone prefix hints */
const TZ_COUNTRY_HINTS = [
    { re: /^Africa\/(Johannesburg|Cape_Town|Pretoria)/i, code: "ZA", name: "South Africa" },
    { re: /^Africa\/(Harare|Maputo)/i, code: "ZW", name: "Zimbabwe" },
    { re: /^Africa\/(Lusaka|Blantyre)/i, code: "ZM", name: "Zambia" },
    { re: /^Africa\/Lagos/i, code: "NG", name: "Nigeria" },
    { re: /^Africa\/Nairobi/i, code: "KE", name: "Kenya" },
    { re: /^Africa\/Accra/i, code: "GH", name: "Ghana" },
    { re: /^Africa\/Kampala/i, code: "UG", name: "Uganda" },
    { re: /^Africa\/Addis_Ababa/i, code: "ET", name: "Ethiopia" },
    { re: /^Africa\/Cairo/i, code: "EG", name: "Egypt" },
    { re: /^Africa\/Casablanca/i, code: "MA", name: "Morocco" },
    { re: /^Asia\/Dubai/i, code: "AE", name: "United Arab Emirates" },
    { re: /^Asia\/Singapore/i, code: "SG", name: "Singapore" },
    { re: /^Asia\/Kuala_Lumpur/i, code: "MY", name: "Malaysia" },
    { re: /^Asia\/Manila/i, code: "PH", name: "Philippines" },
    { re: /^Asia\/Jakarta/i, code: "ID", name: "Indonesia" },
    { re: /^Asia\/(Kolkata|Calcutta)/i, code: "IN", name: "India" },
    { re: /^Asia\/(Shanghai|Chongqing|Urumqi|Hong_Kong|Macau|Taipei)/i, code: "CN", name: "China" },
    { re: /^Asia\/(Karachi|Islamabad)/i, code: "PK", name: "Pakistan" },
    { re: /^Asia\/(Dhaka)/i, code: "BD", name: "Bangladesh" },
    { re: /^Europe\/(London|Dublin)/i, code: "GB", name: "United Kingdom" },
    { re: /^America\/(New_York|Chicago|Los_Angeles|Denver|Phoenix)/i, code: "US", name: "United States" },
    { re: /^America\/Toronto/i, code: "CA", name: "Canada" },
    { re: /^Australia\//i, code: "AU", name: "Australia" },
];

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
    return regionsForMarket(countryCode);
}

/**
 * @param {string} name
 */
export function countryDisplayNameForCode(code) {
    const c = normalizeCountryCode(code);
    if (!c) return null;
    return countryNameForCode(c);
}