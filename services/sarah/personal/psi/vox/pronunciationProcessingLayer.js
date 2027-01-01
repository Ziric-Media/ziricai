/**
 * VOX-03 — prepare display text vs TTS speak text (dictionary + user overrides).
 */
import { buildDictionarySpeakMap } from "./pronunciationDictionary.js";
import { detectPassageLanguage, findUnknownPronunciationCandidates } from "./shonaLanguageDetection.js";

const dictionaryMap = buildDictionarySpeakMap();

/**
 * @param {Record<string, string>|Map<string, string>} userOverrides written → speakForm (any case)
 */
function mergeSpeakMaps(userOverrides = {}) {
    const map = new Map(dictionaryMap);
    const entries =
        userOverrides instanceof Map ? [...userOverrides.entries()] : Object.entries(userOverrides || {});
    for (const [written, speakForm] of entries) {
        const w = String(written || "").trim();
        const s = String(speakForm || "").trim();
        if (!w || !s) continue;
        map.set(w.toLowerCase(), { speakForm: s, source: "user" });
    }
    return map;
}

/**
 * @param {string} match
 * @param {string} speakForm
 */
function preserveCase(match, speakForm) {
    if (match === match.toUpperCase()) return speakForm.toUpperCase();
    if (match[0] === match[0].toUpperCase()) {
        return speakForm.charAt(0).toUpperCase() + speakForm.slice(1);
    }
    return speakForm;
}

/**
 * @param {string} displayText
 * @param {{ userOverrides?: Record<string, string>, enabled?: boolean }} [opts]
 */
export function prepareSarahSpeechText(displayText = "", opts = {}) {
    const display = String(displayText || "");
    const enabled = opts.enabled !== false;
    const passage = detectPassageLanguage(display);
    const speakMap = mergeSpeakMaps(opts.userOverrides);

    if (!enabled || !display.trim()) {
        return {
            display,
            speak: display,
            passage,
            applied: [],
            unknownCandidates: findUnknownPronunciationCandidates(display, speakMap),
        };
    }

    /** @type {{ written: string, speakForm: string, source: string }[]} */
    const applied = [];
    const patterns = [...speakMap.keys()]
        .map((k) => {
            const entry = speakMap.get(k);
            return entry ? { key: k, written: k, speakForm: entry.speakForm, source: entry.source } : null;
        })
        .filter(Boolean)
        .sort((a, b) => b.key.length - a.key.length);

    let speak = display;
    for (const row of patterns) {
        const re = new RegExp(`\\b${row.key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
        speak = speak.replace(re, (m) => {
            const out = preserveCase(m, row.speakForm);
            if (out !== m) {
                applied.push({ written: m, speakForm: out, source: row.source });
            }
            return out;
        });
    }

    speak = speak.replace(/ZANU-PF/gi, (m) => preserveCase(m, "ZAH-noo P F"));

    return {
        display,
        speak,
        passage,
        applied,
        unknownCandidates: findUnknownPronunciationCandidates(display, speakMap),
    };
}

/** Backward-compatible helper */
export function applyShonaPronunciationForTts(text, opts = {}) {
    return prepareSarahSpeechText(text, opts).speak;
}