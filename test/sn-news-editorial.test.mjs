#!/usr/bin/env node
import assert from "node:assert/strict";
import {
    composeSarahArticleBodyFull,
    teaserFromSarahArticle,
    extractSingleStoryDetail,
} from "../services/sarah/news/sarahNewsArticleComposer.js";
import { sarahNewsTopicLabel } from "../services/sarah/news/sarahNewsEditorialPolicy.js";
import { sanitizeSarahNewsStoryForClient } from "../services/sarah/news/sarahNewsPublicSanitize.js";

const story = {
    headline: "Chiefs edge Pirates in tense Soweto derby",
    summary:
        "Kaizer Chiefs secured a late winner at FNB Stadium as the Premier Soccer League title race tightened. Rangers and Sundowns also recorded wins.",
    region: "za",
    publishedAt: Date.now(),
    interest: "sports",
};
const roundup =
    "Kaizer Chiefs secured a late winner at FNB Stadium as supporters spilled onto social media. Also, Pirates signed a new striker and Sundowns lead the table with four games left.";
const focused = extractSingleStoryDetail(story.headline, roundup);
assert.ok(!/Pirates signed/i.test(focused));
const body = composeSarahArticleBodyFull({ ...story, summary: focused, focusedDetail: focused });
assert.ok(body);
assert.ok(!/here's what i'm seeing/i.test(body));
assert.ok(!/story taken from/i.test(body));
assert.ok(teaserFromSarahArticle(body).length > 40);

const label = sarahNewsTopicLabel(story);
assert.match(label, /Soccer/);

const pub = sanitizeSarahNewsStoryForClient({
    ...story,
    articleBody: body,
    publisher: "Hidden",
    link: "https://example.com",
    sourceNote: "Hidden",
});
assert.equal(pub.publisher, undefined);
assert.equal(pub.link, undefined);

console.log("sn-news-editorial.test.mjs: ok");