/**
 * VOX-02 — detect Shona phrases, mixed passages, and name-like tokens for pronunciation.
 */

const SHONA_COMMON = new Set(
    [
        "mhoroi",
        "mangwanani",
        "masikati",
        "manheru",
        "ndatenda",
        "makorokoto",
        "mhoro",
        "hei",
        "ehe",
        "hongu",
        "kwete",
        "ndapota",
        "mwaita",
        "mari",
        "mukadzi",
        "murume",
        "mwana",
        "baba",
        "mai",
        "sekuru",
        "ambuya",
        "zvakanaka",
        "zvakadaro",
    ].map((w) => w.toLowerCase())
);

const LATIN_CAPITALIZED = /\b[A-Z][a-z]+(?:['-][A-Z]?[a-z]+)?\b/g;

/**
 * @param {string} text
 * @returns {{ lang: 'en'|'sn'|'mixed', shonaHits: string[], englishRatio: number }}
 */
export function detectPassageLanguage(text = "") {
    const raw = String(text || "");
    const tokens = raw.toLowerCase().match(/[a-z']+/g) || [];
    if (!tokens.length) return { lang: "en", shonaHits: [], englishRatio: 1 };

    const shonaHits = tokens.filter((t) => SHONA_COMMON.has(t));
    const ratio = shonaHits.length / Math.max(tokens.length, 1);
    if (ratio >= 0.25) return { lang: "sn", shonaHits: [...new Set(shonaHits)], englishRatio: 1 - ratio };
    if (shonaHits.length > 0) return { lang: "mixed", shonaHits: [...new Set(shonaHits)], englishRatio: 1 - ratio };
    return { lang: "en", shonaHits: [], englishRatio: 1 };
}

/**
 * Candidate proper names / local tokens worth pronouncing carefully.
 * @param {string} text
 * @returns {string[]}
 */
export function detectCandidateNameTokens(text = "") {
    const raw = String(text || "");
    const found = new Set();
    let m;
    const re = new RegExp(LATIN_CAPITALIZED.source, "g");
    while ((m = re.exec(raw))) {
        const word = m[0];
        const lower = word.toLowerCase();
        if (["The", "A", "An", "Dr", "Mr", "Mrs", "Ms", "Minister", "Zimbabwe", "South", "Africa"].includes(word)) {
            continue;
        }
        if (SHONA_COMMON.has(lower)) {
            found.add(word);
            continue;
        }
        if (word.length >= 4) found.add(word);
    }
    return [...found].slice(0, 24);
}

/**
 * @param {string} text
 * @param {Map<string, { speakForm: string }>} knownMap keys lowercased
 */
export function findUnknownPronunciationCandidates(text, knownMap) {
    const candidates = detectCandidateNameTokens(text);
    return candidates.filter((w) => !knownMap.has(w.toLowerCase()));
}