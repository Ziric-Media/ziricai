/**
 * PSI-07 — server voice helpers (transcribe + TTS config).
 */
import crypto from "crypto";
import OpenAI from "openai";
import { bootstrapEnv } from "../../../env/startupEnv.js";
import { transcribeAudio } from "../../../openai.js";
import { getPronunciationDictionary, getPublicLexiconPayload } from "./vox/pronunciationDictionary.js";
import { prepareSarahSpeechText } from "./vox/pronunciationProcessingLayer.js";
import { getPronunciationPreferences } from "./vox/pronunciationPreferencesService.js";
import { getReferenceAudioPublicList } from "./vox/referenceAudioCatalog.js";

/** In-memory TTS cache — repeats (Listen again, prefetch hits) skip OpenAI round-trips. */
const ttsResultCache = new Map();
const TTS_CACHE_MAX_ENTRIES = Math.min(96, Math.max(8, Number(process.env.PERSONAL_SARAH_TTS_CACHE_MAX) || 48));

function ttsCacheKey(clean, voice, model) {
    return crypto.createHash("sha256").update(`${model}\0${voice}\0${clean}`).digest("hex");
}

function rememberTtsCache(key, payload) {
    if (!key || !payload?.audioBase64) return;
    if (ttsResultCache.size >= TTS_CACHE_MAX_ENTRIES) {
        const oldest = ttsResultCache.keys().next().value;
        if (oldest) ttsResultCache.delete(oldest);
    }
    ttsResultCache.set(key, payload);
}

bootstrapEnv();

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

export function getPersonalSarahVoiceConfig() {
    const enabled = String(process.env.PERSONAL_SARAH_VOICE_TTS || "true").toLowerCase() !== "false";
    const dict = getPronunciationDictionary();
    return {
        transcription: Boolean(openai),
        textToSpeech: enabled && Boolean(openai),
        streamingDuplex: false,
        voiceNotesInChat: true,
        defaultVoice: process.env.PERSONAL_SARAH_TTS_VOICE || "shimmer",
        model: process.env.PERSONAL_SARAH_TTS_MODEL || "tts-1",
        whisperModel: process.env.OPENAI_WHISPER_MODEL || "whisper-1",
        vox: {
            pronunciationLayer: true,
            dictionaryVersion: dict.version || 1,
            userOverrides: true,
            referenceAudio: true,
        },
        hints: [
            "Record a voice note in chat — audio is transcribed and sent as text.",
            "Use Listen on Sarah replies when text-to-speech is enabled (PSI-07).",
            "Long-press Listen or use Fix pronunciation to teach Sarah how you say a name (VOX-06).",
            "Full duplex interruptible voice is not shipped yet.",
        ],
    };
}

export function getPersonalSarahPronunciationLexicon() {
    return getPublicLexiconPayload();
}

export function getPersonalSarahReferenceAudioCatalog() {
    return {
        entries: getReferenceAudioPublicList(""),
    };
}

/**
 * @param {Buffer} buffer
 * @param {{ mimeType?: string, filename?: string }} opts
 */
export async function transcribePersonalSarahAudio(buffer, opts = {}) {
    const { text } = await transcribeAudio(buffer, opts);
    return { text: String(text || "").trim() };
}

/**
 * @param {string} text
 * @param {{ voice?: string, uid?: string|null }} [opts]
 * @returns {Promise<{ audioBase64: string, mimeType: string }>}
 */
export async function synthesizePersonalSarahSpeech(text, opts = {}) {
    if (!openai) {
        throw Object.assign(new Error("OPENAI_API_KEY not configured"), { status: 503, code: "TTS_UNAVAILABLE" });
    }
    const maxChars = Math.min(4096, Math.max(400, Number(process.env.PERSONAL_SARAH_TTS_MAX_CHARS) || 2200));
    let userOverrides = {};
    let enabled = true;
    const uid = opts.uid ? String(opts.uid) : null;
    if (uid) {
        const prefs = await getPronunciationPreferences(uid);
        enabled = prefs.pronunciationEnabled;
        userOverrides = prefs.pronunciationOverrides || {};
    }
    const prepared = prepareSarahSpeechText(String(text || "").trim(), { userOverrides, enabled });
    const clean = prepared.speak.slice(0, maxChars);
    if (!clean) {
        throw Object.assign(new Error("text required"), { status: 400, code: "TEXT_REQUIRED" });
    }
    const voice = String(opts.voice || process.env.PERSONAL_SARAH_TTS_VOICE || "shimmer").slice(0, 40);
    const model = process.env.PERSONAL_SARAH_TTS_MODEL || "tts-1";
    const responseFormat = process.env.PERSONAL_SARAH_TTS_FORMAT || "mp3";
    const cacheKey = ttsCacheKey(clean, voice, model);
    const cached = ttsResultCache.get(cacheKey);
    if (cached?.audioBase64) {
        return { ...cached, cached: true };
    }
    const response = await openai.audio.speech.create({
        model,
        voice,
        input: clean,
        response_format: responseFormat,
    });
    const buf = Buffer.from(await response.arrayBuffer());
    const mimeType =
        responseFormat === "opus" ? "audio/opus" : responseFormat === "aac" ? "audio/aac" : "audio/mpeg";
    const result = { audioBase64: buf.toString("base64"), mimeType };
    rememberTtsCache(cacheKey, result);
    return result;
}