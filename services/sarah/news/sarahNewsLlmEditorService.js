/**
 * Optional OpenAI rewrite — senior-editor Sarah voice (top stories only).
 */
import OpenAI from "openai";
import { resolveHybridModelRoute, HYBRID_MODULE } from "../../ai/hybridModelRouter.js";
import {
    getCachedLlmRewrite,
    llmRewriteFingerprint,
    setCachedLlmRewrite,
} from "./sarahNewsLlmRewriteCache.js";

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

function newsEditorModelId() {
    const override = String(process.env.SARAH_NEWS_EDITOR_MODEL || "").trim();
    if (override) return override;
    return resolveHybridModelRoute({
        module: HYBRID_MODULE.SARAH_NEWS,
        taskKind: "news_rewrite",
    }).modelId;
}

/**
 * @param {object} story — internal fields may include publisher, link, sourceDetail
 * @param {{ timeoutMs?: number }} [opts]
 * @returns {Promise<{ headline?: string, articleBody?: string }|null>}
 */
export async function llmRewriteStoryAsSarah(story, opts = {}) {
    if (!openai) return null;
    const facts = String(story.sourceDetail || story.summary || "").trim().slice(0, 6000);
    const headline = String(story.headline || "").trim();
    if (!headline || facts.length < 80) return null;

    const fp = llmRewriteFingerprint(story);
    if (!opts.skipCache) {
        const cached = getCachedLlmRewrite(fp);
        if (cached) return cached;
    }

    const topic = story.topicLabel || story.interest || story.region || "news";
    const MODEL = newsEditorModelId();
    const controller = new AbortController();
    const timeoutMs = Math.min(Math.max(Number(opts.timeoutMs) || 22000, 8000), 35000);
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const res = await openai.chat.completions.create(
            {
                model: MODEL,
                temperature: 0.55,
                max_tokens: 900,
                messages: [
                    {
                        role: "system",
                        content: [
                            "You are Sarah, senior editor of Sarah News for readers in Southern Africa and the diaspora.",
                            "Rewrite wire facts into ONE standalone in-app news article about a single event only — never combine multiple unrelated stories in one piece.",
                            "Do not refer to photos, galleries, videos, or images the reader cannot see.",
                            "Rewrite wire facts into an original article: vivid, fair, newsroom-grade storytelling.",
                            "Never name or quote the original outlet, URL, or journalist. Do not say 'according to reports' with a brand.",
                            "For Zimbabwe and South Africa stories, keep local context and names accurate.",
                            "Soccer: lead with scoreline or drama when present; timestamp urgency for breaking matches.",
                            "Entertainment: cover Zimdancehall, Zim hip-hop, amapiano, house, afrobeats with energy when relevant.",
                            "Politics: clear stakes for SA, Zimbabwe, or US when the story is about them.",
                            "International explainers may draw on the analytical style of global affairs desks (e.g. Palki Sharma / WION) without naming them.",
                            "Output strict JSON: {\"headline\":\"...\",\"articleBody\":\"...\"} where articleBody uses paragraph breaks (\\n\\n).",
                            "End with one short line: readers should treat this as Sarah News editorial — not legal or financial advice.",
                        ].join(" "),
                    },
                    {
                        role: "user",
                        content: `Topic hint: ${topic}\nOriginal headline: ${headline}\nFacts to rewrite:\n${facts}`,
                    },
                ],
            },
            { signal: controller.signal }
        );
        const raw = res.choices?.[0]?.message?.content?.trim() || "";
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (!jsonMatch) return null;
        const parsed = JSON.parse(jsonMatch[0]);
        const articleBody = String(parsed.articleBody || "").trim();
        const outHeadline = String(parsed.headline || headline).trim();
        if (articleBody.length < 200) return null;
        const out = { headline: outHeadline, articleBody };
        setCachedLlmRewrite(fp, out);
        return out;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export function sarahNewsLlmRewriteEnabled() {
    if (!openai) return false;
    if (process.env.SARAH_NEWS_LLM_REWRITE === "0") return false;
    return true;
}