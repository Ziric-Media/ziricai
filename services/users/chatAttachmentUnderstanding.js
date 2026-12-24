/**
 * CHAT-01 — Interpret user chat attachments (images + voice) for Sarah contexts.
 */
import OpenAI from "openai";
import { bootstrapEnv } from "../env/startupEnv.js";
import { transcribeAudio } from "../openai.js";
import { resolveHybridModelRoute, HYBRID_MODULE } from "../ai/hybridModelRouter.js";
import {
    getPersonalSarahTurnUsageCollector,
    recordPersonalSarahModelCall,
} from "../sarah/personal/personalSarahTurnUsage.js";
import { getChatMediaContent, parseChatMediaTokenFromUrl } from "./chatMediaService.js";
import { normalizeAttachments } from "./personToPersonConversationService.js";

bootstrapEnv();

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

function uploadIdFromAttachment(att) {
    if (att?.uploadId) return String(att.uploadId);
    const url = String(att?.url || "");
    const match = url.match(/\/api\/chat\/media\/([^/?]+)/);
    return match ? decodeURIComponent(match[1]) : "";
}

async function captionForAttachment(att) {
    const preTranscript = String(att.transcript || "").trim();
    const uploadId = uploadIdFromAttachment(att);
    const token = parseChatMediaTokenFromUrl(att.url) || att.token;
    const mime = String(att.mimeType || "");
    const isAudio =
        mime.startsWith("audio/") ||
        att.kind === "audio" ||
        /\.(webm|ogg|m4a|mp3|wav)(\?|$)/i.test(String(att.url || ""));

    if (isAudio && preTranscript) {
        return `[Voice note]: ${preTranscript}`;
    }
    if (!uploadId || !token) {
        if (isAudio && !preTranscript) return "[Voice note: could not read audio]";
        return null;
    }
    let media;
    try {
        media = await getChatMediaContent(uploadId, token);
    } catch {
        return "[Attachment could not be read]";
    }
    const mediaMime = String(media.mimeType || att.mimeType || "");
    try {
        if (mediaMime.startsWith("image/")) {
            const desc = await describeImage(media.buffer, mediaMime);
            return `[Image — ${att.name || "photo"}]: ${desc}`;
        }
        if (mediaMime.startsWith("audio/") || isAudio) {
            const { text: transcript } = await transcribeAudio(media.buffer, {
                mimeType: mediaMime,
                filename: att.name || "voice.webm",
            });
            const clean = String(transcript || "").trim();
            return clean ? `[Voice note]: ${clean}` : "[Voice note: no speech detected]";
        }
        if (mediaMime.startsWith("video/")) {
            return `[Video attached — ${att.name || "video"}]`;
        }
        const label = att.name || "document";
        const ref = uploadId ? `uploadId=${uploadId}` : "";
        return `[Document — ${label}${ref ? `; ${ref}` : ""}]`;
    } catch (err) {
        return `[${att.name || "Attachment"}: could not interpret — ${err.message}]`;
    }
}

/**
 * @param {object[]} attachments
 * @returns {Promise<{ summary: string, normalized: object[] }>}
 */
export async function enrichMessageWithAttachments(text, attachments = []) {
    const normalized = normalizeAttachments(attachments);
    if (!normalized.length) {
        return { text: String(text || "").trim(), attachments: [], modelContext: String(text || "").trim() };
    }

    const captions = await Promise.all(
        normalized.map(async (att) => {
            const line = await captionForAttachment(att);
            return line || "";
        })
    );

    const visible = String(text || "").trim();
    const modelContext = [visible, ...captions.filter(Boolean)].filter(Boolean).join("\n\n");
    return { text: visible, attachments: normalized, modelContext: modelContext || visible };
}

async function describeImage(buffer, mimeType) {
    if (!openai) return "User shared an image (vision unavailable without OPENAI_API_KEY).";
    const b64 = buffer.toString("base64");
    const visionModel =
        String(process.env.OPENAI_VISION_MODEL || "").trim() ||
        resolveHybridModelRoute({
            module: HYBRID_MODULE.PERSONAL_SARAH,
            taskKind: "vision_caption",
        }).modelId;
    const response = await openai.chat.completions.create({
        model: visionModel,
        messages: [
            {
                role: "user",
                content: [
                    {
                        type: "text",
                        text: "Describe this image in 1–3 concise sentences for a customer-service chat assistant.",
                    },
                    {
                        type: "image_url",
                        image_url: { url: `data:${mimeType};base64,${b64}` },
                    },
                ],
            },
        ],
        max_tokens: 180,
    });
    if (getPersonalSarahTurnUsageCollector()) {
        recordPersonalSarahModelCall({
            model: visionModel,
            usage: response.usage,
            capabilityModule: HYBRID_MODULE.PERSONAL_SARAH,
            round: -1,
        });
    }
    return String(response.choices[0]?.message?.content || "").trim() || "Image attached.";
}