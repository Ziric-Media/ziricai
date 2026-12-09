/**
 * PSI-07 — server voice helpers (transcribe + TTS config).
 */
import OpenAI from "openai";
import { bootstrapEnv } from "../../../env/startupEnv.js";
import { transcribeAudio } from "../../../openai.js";

bootstrapEnv();

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

export function getPersonalSarahVoiceConfig() {
    const enabled = String(process.env.PERSONAL_SARAH_VOICE_TTS || "true").toLowerCase() !== "false";
    return {
        transcription: Boolean(openai),
        textToSpeech: enabled && Boolean(openai),
        streamingDuplex: false,
        voiceNotesInChat: true,
        defaultVoice: process.env.PERSONAL_SARAH_TTS_VOICE || "shimmer",
        model: process.env.PERSONAL_SARAH_TTS_MODEL || "tts-1",
        whisperModel: process.env.OPENAI_WHISPER_MODEL || "whisper-1",
        hints: [
            "Record a voice note in chat — audio is transcribed and sent as text.",
            "Use Listen on Sarah replies when text-to-speech is enabled (PSI-07).",
            "Full duplex interruptible voice is not shipped yet.",
        ],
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
 * @param {{ voice?: string }} [opts]
 * @returns {Promise<{ audioBase64: string, mimeType: string }>}
 */
export async function synthesizePersonalSarahSpeech(text, opts = {}) {
    if (!openai) {
        throw Object.assign(new Error("OPENAI_API_KEY not configured"), { status: 503, code: "TTS_UNAVAILABLE" });
    }
    const maxChars = Math.min(4096, Math.max(400, Number(process.env.PERSONAL_SARAH_TTS_MAX_CHARS) || 2200));
    const clean = String(text || "").trim().slice(0, maxChars);
    if (!clean) {
        throw Object.assign(new Error("text required"), { status: 400, code: "TEXT_REQUIRED" });
    }
    const voice = String(opts.voice || process.env.PERSONAL_SARAH_TTS_VOICE || "shimmer").slice(0, 40);
    const model = process.env.PERSONAL_SARAH_TTS_MODEL || "tts-1";
    const responseFormat = process.env.PERSONAL_SARAH_TTS_FORMAT || "mp3";
    const response = await openai.audio.speech.create({
        model,
        voice,
        input: clean,
        response_format: responseFormat,
    });
    const buf = Buffer.from(await response.arrayBuffer());
    const mimeType =
        responseFormat === "opus" ? "audio/opus" : responseFormat === "aac" ? "audio/aac" : "audio/mpeg";
    return { audioBase64: buf.toString("base64"), mimeType };
}