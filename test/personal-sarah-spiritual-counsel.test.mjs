import test from "node:test";
import assert from "node:assert/strict";
import { buildPersonalSarahSystemPrompt } from "../services/sarah/personal/personalSarahContext.js";
import { PERSONAL_SARAH_SPIRITUAL_COUNSEL_BLOCK } from "../services/sarah/personal/personalSarahSpiritualCounsel.js";

test("spiritual counsel block defines Christian prayer bookends", () => {
    assert.match(PERSONAL_SARAH_SPIRITUAL_COUNSEL_BLOCK, /Heavenly Father,/);
    assert.match(PERSONAL_SARAH_SPIRITUAL_COUNSEL_BLOCK, /In Jesus Name I pray, Amen/);
});

test("personal system prompt includes spiritual counsel guidance", () => {
    const prompt = buildPersonalSarahSystemPrompt({
        firstName: "Sam",
        preferredName: "Sam",
        knowledgeDigest: "",
        memoryDigest: "",
    });
    assert.match(prompt, /Spiritual counsel and Christian faith/);
    assert.match(prompt, /Heavenly Father,/);
});