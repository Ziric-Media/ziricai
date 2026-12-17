/**
 * SN-05 — editorial priorities, topic labels, and ranking boosts for Sarah News.
 */

export const SOCCER_SIGNAL =
    /\b(premier league|epl|la liga|champions league|uefa|psl|premiership|soccer|football|goal|penalt|transfer|manchester|arsenal|liverpool|chelsea|city|barcelona|real madrid|kaizer chiefs|orlando pirates|mamelodi|highlanders|dynamos|caps united|warriors|bafana)\b/i;

export const SOCCER_BREAKING_SIGNAL =
    /\b(breaking|just in|full[- ]time|ft:|ht:|scores?|wins? \d|beats? \d|red card|sent off|injury time|match abandoned|title race|derby)\b/i;

export const ENTERTAINMENT_SIGNAL =
    /\b(zimdancehall|dancehall|zim hip[- ]?hop|hip hop|amapiano|gqom|afrobeats|afrobeat|house music|maskandi|kwaito|mapiana|winky d|hillzy|nutty o|jah prayzah|cassper|kabza|sha sha|tyla|burna boy|wizkid|david o|reality tv|celebrity|album|single release|tour)\b/i;

export const POLITICS_ZA_SIGNAL = /\b(south africa|anc|eff|da\b|mk party|parliament|ramaphosa|gauteng|western cape)\b/i;
export const POLITICS_ZW_SIGNAL = /\b(zimbabwe|zanu|ccc|chamisa|mnangagwa|harare parliament|cabinet)\b/i;
export const POLITICS_US_SIGNAL =
    /\b(united states|u\.s\.|white house|congress|senate|trump|biden|pentagon|supreme court)\b/i;

export const INTERNATIONAL_DESK_SIGNAL =
    /\b(geopolitic|un security|nato|brics|middle east|india china|wion|palki|firstpost|global south)\b/i;

/**
 * @param {{ headline?: string, summary?: string, sourceDetail?: string, interest?: string|null }} story
 */
export function storyHaystack(story) {
    return `${story.headline || ""} ${story.summary || ""} ${story.sourceDetail || ""}`.replace(/\s+/g, " ");
}

/**
 * Short card label (replaces publisher in the UI).
 * @param {object} story
 */
export function sarahNewsTopicLabel(story) {
    const hay = storyHaystack(story).toLowerCase();
    if (SOCCER_SIGNAL.test(hay)) {
        if (/\b(epl|premier league|manchester|arsenal|liverpool)\b/i.test(hay)) return "Soccer · EPL";
        if (/\bla liga|barcelona|real madrid\b/i.test(hay)) return "Soccer · La Liga";
        if (/\bchampions league|uefa\b/i.test(hay)) return "Soccer · Champions League";
        if (/\bpsl|kaizer|orlando pirates|mamelodi|stellenbosch\b/i.test(hay)) return "Soccer · SA Premiership";
        if (/\bzimbabwe|dynamos|highlanders|caps united|warriors\b/i.test(hay)) return "Soccer · Zim PSL";
        return "Soccer";
    }
    if (ENTERTAINMENT_SIGNAL.test(hay)) {
        if (/\bzimdancehall|dancehall\b/i.test(hay)) return "Entertainment · Zimdancehall";
        if (/\bzim hip|hip hop\b/i.test(hay) && /\bzimbabw/i.test(hay)) return "Entertainment · Zim Hip-hop";
        if (/\bamapiano|gqom\b/i.test(hay)) return "Entertainment · Amapiano";
        if (/\bafrobeat|house music|kwaito\b/i.test(hay)) return "Entertainment · Afrobeats & House";
        return "Entertainment";
    }
    if (POLITICS_ZW_SIGNAL.test(hay)) return "Politics · Zimbabwe";
    if (POLITICS_ZA_SIGNAL.test(hay)) return "Politics · South Africa";
    if (POLITICS_US_SIGNAL.test(hay)) return "Politics · United States";
    if (story.interest === "politics" && INTERNATIONAL_DESK_SIGNAL.test(hay)) return "World desk";
    if (story.interest) {
        const map = {
            politics: "Politics",
            sports: "Sport",
            entertainment: "Entertainment",
            business: "Business",
            tech: "Technology",
        };
        if (map[story.interest]) return map[story.interest];
    }
    if (story.region === "za") return "South Africa";
    if (story.region === "zw") return "Zimbabwe";
    return "Sarah News";
}

/**
 * @param {object} story
 */
export function editorialPriorityScore(story) {
    const hay = storyHaystack(story);
    let score = 0;
    if (SOCCER_SIGNAL.test(hay)) score += 3;
    if (ENTERTAINMENT_SIGNAL.test(hay)) score += 3;
    if (POLITICS_ZA_SIGNAL.test(hay)) score += 2;
    if (POLITICS_ZW_SIGNAL.test(hay)) score += 2;
    if (POLITICS_US_SIGNAL.test(hay)) score += 2;
    if (story.interest === "sports" && SOCCER_SIGNAL.test(hay)) score += 2;
    if (story.interest === "entertainment" && ENTERTAINMENT_SIGNAL.test(hay)) score += 2;
    return score;
}

/**
 * @param {object} story
 */
export function detectSarahBreaking(story) {
    const hay = storyHaystack(story);
    const pub = story.publishedAt || 0;
    const ageMs = pub ? Date.now() - pub : 0;
    const freshSoccer = SOCCER_SIGNAL.test(hay) && SOCCER_BREAKING_SIGNAL.test(hay) && ageMs < 4 * 60 * 60 * 1000;
    const freshGeneral =
        /\b(breaking|just in|urgent|developing)\b/i.test(hay) && ageMs < 3 * 60 * 60 * 1000;
    return Boolean(freshSoccer || freshGeneral);
}

const PRIORITY_RESERVES = [
    { label: "soccer", match: (s) => SOCCER_SIGNAL.test(storyHaystack(s)), min: 6 },
    { label: "entertainment", match: (s) => ENTERTAINMENT_SIGNAL.test(storyHaystack(s)), min: 5 },
    {
        label: "politics",
        match: (s) =>
            POLITICS_ZA_SIGNAL.test(storyHaystack(s)) ||
            POLITICS_ZW_SIGNAL.test(storyHaystack(s)) ||
            POLITICS_US_SIGNAL.test(storyHaystack(s)),
        min: 5,
    },
];

/**
 * Boost headline list with standing reader favourites (soccer, entertainment, politics).
 * @param {object[]} rankedStories
 * @param {{ headlineCap?: number }} [opts]
 */
export function applyEditorialPriorityMix(rankedStories, opts = {}) {
    const headlineCap = opts.headlineCap ?? 120;
    const pool = [...(rankedStories || [])];
    const picked = [];
    const pickedIds = new Set();

    for (const band of PRIORITY_RESERVES) {
        let n = 0;
        for (const s of pool) {
            if (n >= band.min) break;
            if (pickedIds.has(s.storyId)) continue;
            if (!band.match(s)) continue;
            picked.push(s);
            pickedIds.add(s.storyId);
            n += 1;
        }
    }

    for (const s of pool) {
        if (picked.length >= headlineCap) break;
        if (pickedIds.has(s.storyId)) continue;
        picked.push(s);
        pickedIds.add(s.storyId);
    }
    return picked;
}