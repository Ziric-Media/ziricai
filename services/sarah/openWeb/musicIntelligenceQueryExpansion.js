/**
 * SWI-MUSIC — chart / trending music research query expansion (Zimbabwe & SA lens).
 */
import { enrichQueryWithUserLocale } from "../personal/personalSarahUserLocale.js";

const MUSIC_CHART_TRIGGER =
    /\b(trending|top(?:ping)?|charts?|streaming|viral|hottest|who is hot)\b.*\b(music|artists?|song|musician|singer|gospel|zimdancehall|amapiano|hip[\s-]?hop)\b|\b(music|artists?|song|gospel)\b.*\b(trending|top(?:ping)?|charts?|streaming|now|this week|2026)\b|\b(charts?|streaming platforms?)\b.*\b(zim|zimbabwe|2026)\b|\b(zim|zimbabwe)\b.*\b(charts?|streaming|trending)\b|\btop\b.*\bcharts?\b.*\b(zim|zimbabwe|streaming)\b|\bzim\s*music\b|\bzimbabwean music\b|\bmusic scene\b.*\b(zim|zimbabwe)\b|\boverview\b.*\b(zim|zimbabwe)\b.*\bmusic\b|\bmusic\b.*\b(at the moment|right now|currently)\b|\bapple music\b.*\b(zim|zimbabwe)\b|\byoutube\b.*\b(trending|chart)\b.*\b(zim|zimbabwe)\b/i;

const GOSPEL_SEGMENT = /\bgospel\b|\bworship\b|\bchristian music\b|\bchoir\b/i;

const MAINSTREAM_PACK = [
    "Zimbabwe Apple Music top songs chart today",
    "YouTube trending music videos Zimbabwe",
    "Zimbabwe music chart Hulengende Jnr Spragga Sane Wav 2026",
    "Zim dancehall trending songs Zimbabwe streaming",
    "Soundcharts Zimbabwe Apple Music chart",
    "Zimbabwe music news trending artists this week",
];

const GOSPEL_PACK = [
    "Zimbabwe gospel music chart top songs December 2026",
    "Zimbabwe Christian gospel chart icharts Minister Michael Mahendere",
    "Everton Mlalazi gospel Zimbabwe chart 2026",
    "The Unveiled Ngcwele Zimbabwe gospel streaming",
    "Janet Manyowa gospel chart Zimbabwe current",
    "Zimpraise gospel chart Zimbabwe live",
];

/**
 * @param {string} message
 * @param {string} [conversationBlob]
 */
export function messageLooksLikeMusicIntelligence(message = "", conversationBlob = "") {
    const blob = `${conversationBlob} ${message}`.trim();
    if (blob.length < 8) return false;
    if (MUSIC_CHART_TRIGGER.test(blob)) return true;
    if (/\bwhat about gospel\b/i.test(message) && /\b(zim|zimbabwe|music|artist)\b/i.test(blob)) return true;
    return false;
}

/**
 * @param {string} message
 * @param {string} [conversationBlob]
 */
export function musicIntelligenceGospelFocus(message = "", conversationBlob = "") {
    const blob = `${conversationBlob} ${message}`;
    return GOSPEL_SEGMENT.test(blob);
}

/**
 * @param {string} message
 * @param {{ country?: string, city?: string }} locale
 * @param {string} [conversationBlob]
 * @returns {{ queries: string[], gospelFocus: boolean }}
 */
export function expandMusicIntelligenceQueries(message = "", locale = {}, conversationBlob = "") {
    const raw = String(message || "")
        .replace(/[^\w\s'?.,/-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    const gospelFocus = musicIntelligenceGospelFocus(message, conversationBlob);
    /** @type {string[]} */
    const out = [];
    const push = (q) => {
        const t = String(q || "").trim();
        if (!t || out.some((x) => x.toLowerCase() === t.toLowerCase())) return;
        out.push(t);
    };

    push(raw.slice(0, 160));
    const pack = gospelFocus ? GOSPEL_PACK : MAINSTREAM_PACK;
    for (const q of pack) push(q);
    if (!gospelFocus) {
        push(`${raw} Zimbabwe Apple Music YouTube chart positions`);
    } else {
        push("Zimbabwe worship gospel singles chart top 10 this week");
    }

    if (/\bsouth africa\b|\bsa\b/i.test(raw) || locale.country === "South Africa" || locale.country === "ZA") {
        push("South Africa Apple Music trending artists Tyla Amapiano chart");
    }

    const enriched = out.map((q) => enrichQueryWithUserLocale(q, locale));
    return { queries: enriched.slice(0, 10), gospelFocus };
}

/**
 * @param {{ url?: string|null, title?: string, snippet?: string }[]} results
 * @returns {string[]}
 */
export function pickMusicChartDeepReadUrls(results = []) {
    const scored = [];
    for (const r of results) {
        const url = String(r.url || "").trim();
        if (!url.startsWith("http")) continue;
        const hay = `${url} ${r.title || ""} ${r.snippet || ""}`.toLowerCase();
        let score = 0;
        if (/soundcharts|icharts|apple\.com\/.*chart|music\.apple|kworb|officialcharts/i.test(hay)) score += 5;
        if (/youtube\.com\/playlist|charts|trending/i.test(hay)) score += 4;
        if (/gospel|worship|christian/i.test(hay)) score += 2;
        if (/instagram\.com\/reel|news|herald|chronicle|hmetro/i.test(hay)) score += 2;
        if (/wikipedia\.org/i.test(hay)) score -= 2;
        if (score > 0) scored.push({ url, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 2).map((s) => s.url);
}