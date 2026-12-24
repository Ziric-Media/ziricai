/**
 * SWI — expand named-entity questions into multiple search queries (aliases, spellings, official sources).
 */
import { enrichQueryWithUserLocale } from "../personal/personalSarahUserLocale.js";

const ENTITY_TRIGGER =
    /\bwho is\b|\bwho was\b|\bwho are\b|\btell me about\b|\bwhat do you know about\b|\bbiography\b|\bminister of\b|\bministry of\b|\bgovernment of\b|\bportrait of\b|\bpodcast\b|\bdj\s+[a-z]/i;

const DR_OR_TITLE = /\bdr\.?\s+[A-Z][a-z]|\bminister\b|\bministry\b|\bsecretary\b/i;

/** @typedef {{ id: string, patterns: RegExp[], queries: string[] }} AliasPack */

/** @type {AliasPack[]} */
const KNOWN_ALIAS_PACKS = [
    {
        id: "zw_ict_mavetera",
        patterns: [/mavetera/i, /tatenda.{0,20}ict/i, /ict.{0,30}zimbabwe.{0,20}minister/i],
        queries: [
            "Tatenda Annastacia Mavetera Zimbabwe ICT Minister",
            "Tatenda Mavetera Ministry ICT Postal Courier Services Zimbabwe",
            "Tatenda Mavetera ITU biography",
            "Zimbabwe Ministry of Information Communication Technology official website",
            "Smart Africa CMICT chair Tatenda Mavetera",
        ],
    },
    {
        id: "dj_ollah7",
        patterns: [/dj\s*ola/i, /ola\s*seven/i, /ollah\s*7/i, /owen\s*madondo/i],
        queries: [
            "DJ Ollah 7 podcast Zimbabwe Owen Madondo",
            "The Ollah 7 Podcast On The Spot",
            "DJ Ola Seven Zimbabwe podcast",
            "Ollah 7 Trending Stories Life N Stuff",
        ],
    },
    {
        id: "zw_ministry_ict",
        patterns: [/ministry of\s*(ict|information communication)/i, /ict\s*ministry\s*zimbabwe/i],
        queries: [
            "Zimbabwe Ministry ICT Postal Courier Services website",
            "POTRAZ Zimbabwe postal courier ministry",
            "Zimbabwe National AI Strategy 2026",
            "ictministry.gov.zw",
        ],
    },
];

/**
 * @param {string} message
 * @returns {boolean}
 */
export function messageLooksLikeEntityResearch(message = "") {
    const m = String(message || "").trim();
    if (!m || m.length < 8) return false;
    if (ENTITY_TRIGGER.test(m)) return true;
    if (DR_OR_TITLE.test(m) && /\b[A-Z][a-z]+/.test(m)) return true;
    return false;
}

/**
 * @param {string} message
 * @param {{ country?: string, city?: string }} locale
 * @returns {string[]}
 */
export function expandEntityResearchQueries(message = "", locale = {}) {
    const raw = String(message || "")
        .replace(/[^\w\s'?.,-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    const m = raw.toLowerCase();
    /** @type {string[]} */
    const out = [];

    const push = (q) => {
        const t = String(q || "").trim();
        if (!t || t.length < 4) return;
        if (out.some((x) => x.toLowerCase() === t.toLowerCase())) return;
        out.push(t);
    };

    push(raw.slice(0, 160));

    const who = raw.match(/\bwho is\s+(.+)/i) || raw.match(/\bwho was\s+(.+)/i) || raw.match(/\btell me about\s+(.+)/i);
    if (who?.[1]) {
        const subject = who[1].replace(/[?.!]+$/, "").trim();
        push(subject);
        push(`${subject} biography`);
        if (/zimbabwe|zw\b/i.test(m) || locale.country === "ZW") {
            push(`${subject} Zimbabwe`);
        }
        if (/south africa|\bsa\b/i.test(m) || locale.country === "ZA") {
            push(`${subject} South Africa`);
        }
    }

    for (const pack of KNOWN_ALIAS_PACKS) {
        if (pack.patterns.some((re) => re.test(m))) {
            for (const q of pack.queries) push(q);
        }
    }

    if (/\bministry\b/i.test(m) && /zimbabwe|zw\b/i.test(m + (locale.country || ""))) {
        push("Zimbabwe government ministry official site");
    }

    const enriched = out.map((q) => enrichQueryWithUserLocale(q, locale));
    return enriched.slice(0, 8);
}

/**
 * Prefer official / encyclopaedic URLs for deep read.
 * @param {{ url?: string|null, title?: string }[]} results
 * @returns {string[]}
 */
export function pickDeepReadUrls(results = []) {
    const scored = [];
    for (const r of results) {
        const url = String(r.url || "").trim();
        if (!url.startsWith("http")) continue;
        let score = 0;
        if (/\.gov\.|\.gov\.zw|itu\.int|wikipedia\.org|smartafrica\.org/i.test(url)) score += 5;
        if (/ministry|minister|biography|about/i.test(`${url} ${r.title || ""}`)) score += 2;
        if (/facebook\.com|instagram\.com|tiktok\.com/i.test(url)) score -= 3;
        scored.push({ url, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored
        .filter((s) => s.score > 0)
        .slice(0, 2)
        .map((s) => s.url);
}