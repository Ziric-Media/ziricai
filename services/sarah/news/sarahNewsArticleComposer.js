/**
 * SN-02 — Sarah-authored reader copy (rewritten from RSS facts, no outlet names in copy).
 */

import { decodeEntities } from "./sarahNewsRss.js";
import {
    detectSarahBreaking,
    sarahNewsTopicLabel,
    SOCCER_SIGNAL,
    storyHaystack,
} from "./sarahNewsEditorialPolicy.js";

export const MIN_STORY_DETAIL_CHARS = 80;
const MAX_DETAIL_FOR_BODY = 900;
const MAX_BODY_SENTENCES = 5;
const MAX_DETAIL_FOR_READER = 2_800;
const MAX_READER_BODY_SENTENCES = 10;

const ROUNDUP_BREAK_RE =
    /\n\s*(Also,|Meanwhile,|In other news|Elsewhere,|More on this story|Read more:|Related:|Watch:|Video:|Gallery:|Slideshow:)/i;

const IMAGE_REF_RE =
    /\b(photo|picture|image|images|slideshow|gallery|see (the )?picture|shown above|as pictured|file photo|getty images|reuters photo)\b[^.!?]*[.!?]?/gi;

function splitSentences(text) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return [];
    return clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((s) => s.trim()) || [clean];
}

function formatTimeStamp(publishedAt) {
    if (!publishedAt) return "";
    try {
        return new Date(publishedAt).toLocaleString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
            day: "numeric",
            month: "short",
            timeZone: "Africa/Johannesburg",
        });
    } catch {
        return "";
    }
}

function softenSentence(sentence) {
    let s = String(sentence || "").trim();
    s = s.replace(/^[\s—–-]+/, "");
    s = s.replace(/\b(said|says|according to reports|reports say)\b/gi, "noted");
    return s;
}

function openingHook(story, leadSentence) {
    const topic = sarahNewsTopicLabel(story);
    const ts = formatTimeStamp(story.publishedAt);
    const hay = storyHaystack(story);
    if (detectSarahBreaking(story) && SOCCER_SIGNAL.test(hay) && ts) {
        return `${ts} — ${softenSentence(leadSentence)}`;
    }
    if (topic.startsWith("Soccer")) {
        return softenSentence(leadSentence);
    }
    if (story.region === "zw") {
        return softenSentence(leadSentence);
    }
    if (story.region === "za") {
        return softenSentence(leadSentence);
    }
    return softenSentence(leadSentence);
}

function closingEditorialNote() {
    return "Sarah News is edited for clarity and context inside the app — not legal or financial advice.";
}

function headlineTokens(headline) {
    return String(headline || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 3 && !["with", "from", "that", "this", "after", "over"].includes(w));
}

function sentenceHeadlineScore(sentence, tokens) {
    if (!tokens.length) return 1;
    const hay = String(sentence || "").toLowerCase();
    let score = 0;
    for (const t of tokens) {
        if (hay.includes(t)) score += 1;
    }
    return score;
}

/**
 * Keep one RSS story — drop roundups, unrelated sentences, and image captions.
 * @param {string} headline
 * @param {string} detail
 */
export function extractSingleStoryDetail(headline, detail) {
    let text = decodeEntities(detail || "");
    text = text.replace(/<img[^>]*>/gi, " ");
    text = text.replace(/<[^>]+>/g, " ");
    const breakAt = text.search(ROUNDUP_BREAK_RE);
    if (breakAt > 120) text = text.slice(0, breakAt).trim();
    const alsoParts = text.split(/\s+Also[, ]/i);
    if (alsoParts.length > 1 && alsoParts[0].length > 24) text = `${alsoParts[0].trim()}.`;
    text = text.replace(IMAGE_REF_RE, " ").replace(/\s+/g, " ").trim();

    const tokens = headlineTokens(headline);
    const sentences = splitSentences(text);
    if (sentences.length <= MAX_READER_BODY_SENTENCES) {
        return text.slice(0, MAX_DETAIL_FOR_READER);
    }

    const scored = sentences.map((s, i) => ({ s, i, score: sentenceHeadlineScore(s, tokens) }));
    const maxScore = Math.max(...scored.map((x) => x.score), 0);
    const threshold = maxScore > 0 ? Math.max(1, maxScore - 1) : 0;
    const picked = [];
    for (const row of scored) {
        if (row.score >= threshold || (picked.length && row.i - picked[picked.length - 1].i <= 1)) {
            picked.push(row);
        }
        if (picked.length >= MAX_READER_BODY_SENTENCES) break;
    }
    if (!picked.length) return sentences.slice(0, MAX_READER_BODY_SENTENCES).join(" ");
    return picked.map((x) => x.s).join(" ").slice(0, MAX_DETAIL_FOR_READER);
}

/**
 * @param {{ headline?: string, summary?: string, description?: string }} story
 */
export function storyHasPublishableDetail(story) {
    const headline = String(story.headline || "").trim();
    const summary = String(story.summary ?? story.description ?? "").trim();
    if (!headline || summary.length < MIN_STORY_DETAIL_CHARS) return false;

    const normTitle = headline.replace(/\s+/g, " ").toLowerCase();
    const normSum = summary.replace(/\s+/g, " ").toLowerCase();
    if (normSum === normTitle) return false;
    if (normSum.startsWith(normTitle) && summary.length < headline.length + 40) return false;

    const sentences = splitSentences(summary);
    if (!sentences.length) return false;
    const longest = sentences.reduce((a, x) => Math.max(a, x.length), 0);
    if (longest < 50 && summary.length < MIN_STORY_DETAIL_CHARS + 20) return false;

    return true;
}

/**
 * Card / digest teaser from Sarah article text.
 * @param {string} articleBody
 * @param {number} maxLen
 */
export function teaserFromSarahArticle(articleBody, maxLen = 200) {
    const first = String(articleBody || "")
        .split(/\n\n+/)
        .map((p) => p.trim())
        .filter(Boolean)[0];
    const clean = first?.replace(/^\d{1,2}\s\w{3},?\s*\d{1,2}:\d{2}\s*—\s*/i, "").trim() || "";
    if (clean.length <= maxLen) return clean;
    const slice = clean.slice(0, maxLen);
    const lastSpace = slice.lastIndexOf(" ");
    return `${(lastSpace > maxLen * 0.55 ? slice.slice(0, lastSpace) : slice).trim()}…`;
}

/**
 * @param {{ headline?: string, summary?: string, region?: string|null, publishedAt?: number }} story
 * @returns {string|null}
 */
export function composeSarahArticleBody(story) {
    const focused =
        story.focusedDetail ||
        extractSingleStoryDetail(story.headline, story.summary || story.description || "");
    if (!storyHasPublishableDetail({ ...story, summary: focused })) return null;

    let summary = focused;
    if (summary.length > MAX_DETAIL_FOR_BODY) {
        summary = `${summary.slice(0, MAX_DETAIL_FOR_BODY).replace(/\s+\S*$/, "").trim()}…`;
    }
    const sentences = splitSentences(summary).slice(0, MAX_BODY_SENTENCES);
    const lead = openingHook(story, sentences[0] || summary);
    const mid = sentences.slice(1, 4).map(softenSentence).join(" ");

    const paragraphs = [lead];
    if (mid.length >= 50) paragraphs.push(mid);
    paragraphs.push(closingEditorialNote());
    return paragraphs.join("\n\n");
}

/**
 * @param {{ headline?: string, summary?: string, description?: string, region?: string|null, publishedAt?: number }} story
 */
export function storySourceDetail(story) {
    return decodeEntities(story.sourceDetail ?? story.summary ?? story.description ?? "");
}

export function composeSarahArticleBodyFull(story) {
    const raw = storySourceDetail(story);
    const fullDetail =
        story.focusedDetail || extractSingleStoryDetail(story.headline || "", raw);
    if (!storyHasPublishableDetail({ ...story, summary: fullDetail })) return null;

    let summary = fullDetail;
    if (summary.length > MAX_DETAIL_FOR_READER) {
        summary = `${summary.slice(0, MAX_DETAIL_FOR_READER).replace(/\s+\S*$/, "").trim()}…`;
    }
    const sentences = splitSentences(summary).slice(0, MAX_READER_BODY_SENTENCES);
    if (!sentences.length) return composeSarahArticleBody(story);

    const paragraphs = [];
    if (sentences[0]) paragraphs.push(openingHook(story, sentences[0]));
    const body = sentences.slice(1);
    if (body.length) {
        const chunkSize = 3;
        for (let i = 0; i < body.length; i += chunkSize) {
            const chunk = body.slice(i, i + chunkSize).map(softenSentence).join(" ");
            if (chunk.length >= 40) paragraphs.push(chunk);
        }
    }
    paragraphs.push(closingEditorialNote());
    return paragraphs.join("\n\n");
}

/**
 * Prefer a wide hero from BBC thumbnail URLs.
 * @param {string|null} imageUrl
 */
export function heroImageUrl(imageUrl) {
    if (!imageUrl) return null;
    const u = String(imageUrl);
    if (u.includes("ichef.bbci.co.uk") && u.includes("/standard/240/")) {
        return u.replace("/standard/240/", "/standard/976/");
    }
    if (u.includes("ichef.bbci.co.uk") && u.includes("/240/")) {
        return u.replace("/240/", "/976/");
    }
    return u;
}