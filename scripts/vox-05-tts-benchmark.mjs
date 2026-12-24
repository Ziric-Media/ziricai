#!/usr/bin/env node
/**
 * VOX-05 — benchmark harness for TTS providers on Zimbabwe / Shona test phrases.
 * Usage: node scripts/vox-05-tts-benchmark.mjs [--openai]
 * Writes docs/architecture/VOX-05_BENCHMARK_RESULTS.md (append run).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prepareSarahSpeechText } from "../services/sarah/personal/psi/vox/pronunciationProcessingLayer.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "docs/architecture/VOX-05_BENCHMARK_RESULTS.md");

const PHRASES = [
    "Dr. Tatenda Mavetera is Zimbabwe's Minister of ICT.",
    "Mhoroi — mangwanani from Harare.",
    "DJ Ollah Seven and Owen Madondo host the podcast.",
    "POTRAZ and ZimPost report to the ministry.",
];

const providers = {
    openai: Boolean(process.env.OPENAI_API_KEY) && process.argv.includes("--openai"),
};

async function synthOpenAi(speakText) {
    const OpenAI = (await import("openai")).default;
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const voice = process.env.PERSONAL_SARAH_TTS_VOICE || "shimmer";
    const model = process.env.PERSONAL_SARAH_TTS_MODEL || "tts-1";
    const res = await client.audio.speech.create({ model, voice, input: speakText.slice(0, 500) });
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length;
}

async function main() {
    const lines = [`\n## Run ${new Date().toISOString()}`, ""];
    for (const phrase of PHRASES) {
        const prepared = prepareSarahSpeechText(phrase);
        lines.push(`### Phrase`, `- Display: ${phrase}`, `- Speak: ${prepared.speak}`, "");
        if (providers.openai) {
            try {
                const bytes = await synthOpenAi(prepared.speak);
                lines.push(`- OpenAI TTS bytes: ${bytes}`, "");
            } catch (err) {
                lines.push(`- OpenAI error: ${err.message}`, "");
            }
        } else {
            lines.push(`- OpenAI: skipped (pass --openai with OPENAI_API_KEY to generate audio)`, "");
        }
        lines.push(`- Azure / Google / Gemini: manual listening compare — see VOX-05_BENCHMARK_TEMPLATE.md`, "");
    }
    if (!fs.existsSync(OUT)) {
        fs.writeFileSync(
            OUT,
            "# VOX-05 — TTS benchmark results\n\nAutomated runs append below. Score pronunciation 1–5 per phrase in UAT.\n",
            "utf8"
        );
    }
    fs.appendFileSync(OUT, lines.join("\n"), "utf8");
    console.log(`Appended benchmark to ${OUT}`);
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});