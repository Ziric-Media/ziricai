import test from "node:test";
import assert from "node:assert/strict";

const {
    messageLooksLikeMusicIntelligence,
    musicIntelligenceGospelFocus,
    expandMusicIntelligenceQueries,
} = await import("../services/sarah/openWeb/musicIntelligenceQueryExpansion.js");

test("detects Zim music overview and trending prompts", () => {
    assert.equal(messageLooksLikeMusicIntelligence("overview of Zim music at the moment"), true);
    assert.equal(messageLooksLikeMusicIntelligence("who is the trending artists now", "Zimbabwean music"), true);
    assert.equal(messageLooksLikeMusicIntelligence("top the charts on streaming platforms 2026 Zimbabwe"), true);
});

test("gospel follow-up in music thread", () => {
    const blob = "Zimbabwe music streaming charts 2026";
    assert.equal(messageLooksLikeMusicIntelligence("What about gospel in Zim", blob), true);
    assert.equal(musicIntelligenceGospelFocus("What about gospel in Zim", blob), true);
});

test("mainstream expansion includes chart platform queries", () => {
    const { queries, gospelFocus } = expandMusicIntelligenceQueries(
        "Who tops Zimbabwe Apple Music this week?",
        { country: "Zimbabwe" },
    );
    assert.equal(gospelFocus, false);
    const joined = queries.join(" ").toLowerCase();
    assert.match(joined, /apple music|youtube|chart/);
    assert.match(joined, /zimbabwe/);
    assert.ok(queries.length >= 5);
});

test("gospel expansion uses gospel chart pack", () => {
    const { queries, gospelFocus } = expandMusicIntelligenceQueries(
        "Trending Zimbabwean gospel artists",
        { country: "Zimbabwe" },
    );
    assert.equal(gospelFocus, true);
    const joined = queries.join(" ").toLowerCase();
    assert.match(joined, /gospel|worship|mahendere|everton/);
});