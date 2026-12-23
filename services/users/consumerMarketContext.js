/**
 * Consumer market lens — Sarah News regions, Discover network scope, and Personal Sarah locale guidance.
 */
import { Country } from "country-state-city";

export function countryNameForCode(code) {
    const c = String(code || "").trim().toUpperCase();
    if (!c) return null;
    return Country.getCountryByCode(c)?.name || null;
}

export function normalizeCountryCode(raw) {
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
    if (/china|中华人民共和国/i.test(s)) return "CN";
    if (/pakistan/i.test(s)) return "PK";
    if (/bangladesh/i.test(s)) return "BD";
    if (/united states|usa/i.test(s)) return "US";
    if (/united kingdom|britain/i.test(s)) return "GB";
    return null;
}

/** ISO-3166 alpha-2 → primary Sarah News region id */
export const COUNTRY_TO_PRIMARY_NEWS_REGION = {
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
    IN: "in",
    PK: "in",
    BD: "in",
    LK: "in",
    NP: "in",
    CN: "cn",
    HK: "cn",
    MO: "cn",
    TW: "cn",
    US: "world",
    GB: "world",
    AU: "world",
    CA: "world",
    FR: "world",
    DE: "world",
    SG: "world",
    MY: "world",
    AE: "world",
};

const LEGACY_SA_LISTING_DEFAULT = "ZA";

/**
 * @param {string|null|undefined} countryCode
 * @returns {string[]}
 */
export function sarahNewsRegionsForCountryCode(countryCode) {
    const code = normalizeCountryCode(countryCode);
    const primary = code ? COUNTRY_TO_PRIMARY_NEWS_REGION[code] : null;
    const regions = [];
    if (primary === "za") regions.push("za", "africa", "world");
    else if (primary === "zw") regions.push("zw", "africa", "world");
    else if (primary === "africa") regions.push("africa", "world");
    else if (primary === "in") regions.push("in", "world");
    else if (primary === "cn") regions.push("cn", "world");
    else regions.push("world", "africa");
    return [...new Set(regions)];
}

/**
 * @param {{ country?: string, countryCode?: string }} profile
 * @param {{ code?: string|null }} [inferred]
 */
export function consumerMarketCountryCode(profile = {}, inferred = {}) {
    const fromProfile = normalizeCountryCode(profile.countryCode || profile.country);
    if (fromProfile) return fromProfile;
    const fromInfer = normalizeCountryCode(inferred.code);
    if (fromInfer) return fromInfer;
    return null;
}

/** @param {string|null|undefined} code */
export function defaultTimezoneForCountryCode(code) {
    const c = normalizeCountryCode(code);
    if (c === "IN") return "Asia/Kolkata";
    if (c === "CN") return "Asia/Shanghai";
    if (c === "ZW") return "Africa/Harare";
    if (c === "GB") return "Europe/London";
    if (c === "US") return "America/New_York";
    if (c === "AU") return "Australia/Sydney";
    if (c === "ZA") return "Africa/Johannesburg";
    return "UTC";
}

/** @param {string|null|undefined} code */
export function intlLocaleForCountryCode(code) {
    const c = normalizeCountryCode(code);
    if (c === "IN") return "en-IN";
    if (c === "CN") return "zh-CN";
    if (c === "ZA") return "en-ZA";
    if (c === "ZW") return "en-ZW";
    if (c === "GB") return "en-GB";
    if (c === "US") return "en-US";
    return "en";
}

const MARKET_HINTS = [
    { code: "IN", re: /\bindia\b|\bmumbai\b|\bdelhi\b|\bbengaluru\b|\bbangalore\b|\bchennai\b|\bkolkata\b|\bhyderabad\b|\bpune\b|\bahmedabad\b|\buttar pradesh\b|\bmaharashtra\b|\btamil nadu\b/i },
    { code: "CN", re: /\bchina\b|\bbeijing\b|\bshanghai\b|\bshenzhen\b|\bguangzhou\b|\bchinese\b|\bmainland china\b|\bhong kong\b/i },
    { code: "ZW", re: /\bzimbabwe\b|\bharare\b|\bbulawayo\b|\bmutare\b/i },
    { code: "ZA", re: /\bsouth africa\b|\bgauteng\b|\bcape town\b|\bjohannesburg\b|\bdurban\b|\bpretoria\b/i },
    { code: "NG", re: /\bnigeria\b|\blagos\b|\babuja\b/i },
    { code: "KE", re: /\bkenya\b|\bnairobi\b/i },
    { code: "GB", re: /\bunited kingdom\b|\bengland\b|\blondon\b|\bscotland\b|\bwales\b/i },
    { code: "US", re: /\bunited states\b|\busa\b|\bnew york\b|\bcalifornia\b|\btexas\b/i },
];

/**
 * @param {object} card — Discover card
 * @returns {string|null} ISO country code
 */
export function inferDiscoverListingMarketCountry(card) {
    const explicit = normalizeCountryCode(card?.marketCountry || card?.countryCode || card?.country);
    if (explicit) return explicit;
    const locObj = card?.location;
    if (locObj && typeof locObj === "object") {
        const fromLoc = normalizeCountryCode(locObj.country || locObj.countryCode);
        if (fromLoc) return fromLoc;
    }
    const companyId = String(card?.companyId || card?.id || "").toLowerCase();
    if (companyId.endsWith("-za") || companyId.includes("-za-")) return "ZA";
    if (companyId.endsWith("-in") || companyId.includes("-in-")) return "IN";
    if (companyId.endsWith("-cn") || companyId.includes("-cn-")) return "CN";
    const hay = [
        typeof locObj === "string" ? locObj : "",
        card?.city,
        card?.region,
        card?.address,
        ...(Array.isArray(card?.serviceAreas) ? card.serviceAreas : []),
        ...(Array.isArray(card?.tags) ? card.tags : []),
    ]
        .filter(Boolean)
        .join(" ");
    for (const row of MARKET_HINTS) {
        if (row.re.test(hay)) return row.code;
    }
    return null;
}

/**
 * @param {object} card
 * @param {string|null|undefined} consumerMarketCode
 */
export function discoverListingMatchesConsumerMarket(card, consumerMarketCode) {
    const market = normalizeCountryCode(consumerMarketCode) || LEGACY_SA_LISTING_DEFAULT;
    const listing = inferDiscoverListingMarketCountry(card);
    if (!listing) return market === LEGACY_SA_LISTING_DEFAULT;
    return listing === market;
}

/**
 * Human-facing Sarah guidance block for Personal Sarah (culture + practical norms, not stereotypes).
 * @param {string|null|undefined} countryCode
 * @param {string|null|undefined} countryName
 */
export function buildPersonalSarahMarketBlock(countryCode, countryName) {
    const code = normalizeCountryCode(countryCode);
    const name = countryName || countryNameForCode(code) || Country.getCountryByCode(code || "")?.name || "their country";
    if (!code) {
        return `User market lens:
- Country is not set on the profile yet — infer from timezone/locale when answering "here" or "local", and suggest they confirm **Profile → Country** for sharper News and Discover.
- Do not assume South Africa unless locale is clearly en-ZA or the user mentions SA/ZA places.`;
    }

    const common = `User market lens (${name}, ${code}):
- Treat "${name}" as the default for "here", local prices, holidays, schools, and news unless the user names another place.
- Match tone to the user: respectful, practical, and clear; use familiar local references (currency, major cities, common apps) when helpful.
- Sarah Network and Discover prioritise businesses listed for this market — say when listings are thin and offer open-web research.
- Sarah News edition should emphasise regions tuned to ${code}; cite local context when summarising headlines.`;

    if (code === "IN") {
        return `${common}
- Currency: INR (₹); UPI and digital wallets are everyday — mention them for payments when relevant.
- Time zone default: Asia/Kolkata (IST). Major festivals (Diwali, Holi, Eid, regional calendars) matter for scheduling and tone.
- Cricket, Bollywood, and state-level politics are common interests — use searchOpenWeb for current scores and policy news.
- Education: boards (CBSE, ICSE, state boards), JEE/NEET seasons, and university admissions are sensitive topics — be factual and cite sources.`;
    }
    if (code === "CN") {
        return `${common}
- Currency: CNY (¥). Time zone default: Asia/Shanghai.
- WeChat/Alipay-style mobile payments dominate — frame commerce and bookings accordingly when discussing how people pay.
- Spring Festival and national holiday windows affect shipping, support hours, and travel — mention when scheduling.
- Prefer authoritative business/tech/health sources; summarise carefully on geopolitical topics and defer to the user's stated view when opinions are divided.`;
    }
    if (code === "ZA") {
        return `${common}
- Currency: ZAR (rand). Load-shedding / municipal service context can affect plans — acknowledge when relevant.
- Provinces and cities (Gauteng, Cape Town, Durban, etc.) are the usual local anchors.`;
    }
    if (code === "ZW") {
        return `${common}
- Currency: ZiG/USD context varies — verify current pricing via searchOpenWeb when money is central.
- Harare/Bulawayo locality; verify clinics and regulators (e.g. HPA) for medical claims.`;
    }

    return common;
}