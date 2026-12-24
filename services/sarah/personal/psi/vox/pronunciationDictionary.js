/**
 * VOX-01 — load structured pronunciation dictionary.
 */
import dictionary from "./shonaPronunciationDictionary.json" with { type: "json" };

/** @typedef {{ written: string, speakForm: string, category?: string, verified?: string, aliases?: string[] }} DictEntry */

/**
 * @returns {{ version: number, entries: DictEntry[] }}
 */
export function getPronunciationDictionary() {
    return dictionary;
}

/**
 * @returns {Map<string, { speakForm: string, source: string }>}
 */
export function buildDictionarySpeakMap() {
    /** @type {Map<string, { speakForm: string, source: string }>} */
    const map = new Map();
    for (const entry of dictionary.entries || []) {
        const written = String(entry.written || "").trim();
        const speakForm = String(entry.speakForm || "").trim();
        if (!written || !speakForm) continue;
        map.set(written.toLowerCase(), { speakForm, source: "dictionary" });
        for (const alias of entry.aliases || []) {
            const a = String(alias || "").trim();
            if (a) map.set(a.toLowerCase(), { speakForm, source: "dictionary_alias" });
        }
    }
    return map;
}

/**
 * Public lexicon for clients (no internal notes).
 */
export function getPublicLexiconPayload() {
    return {
        version: dictionary.version,
        locale: dictionary.locale,
        entries: (dictionary.entries || []).map((e) => ({
            written: e.written,
            speakForm: e.speakForm,
            category: e.category || null,
            verified: e.verified || null,
        })),
    };
}