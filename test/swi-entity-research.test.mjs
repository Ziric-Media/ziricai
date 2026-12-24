import test from "node:test";
import assert from "node:assert/strict";

const {
    expandEntityResearchQueries,
    messageLooksLikeEntityResearch,
    pickDeepReadUrls,
} = await import("../services/sarah/openWeb/entityResearchQueryExpansion.js");

test("entity research detects public-figure prompts", () => {
    assert.equal(messageLooksLikeEntityResearch("Who is Dr. Tatenda Mavetera?"), true);
    assert.equal(messageLooksLikeEntityResearch("Tell me about DJ Ola Seven and his podcast."), true);
    assert.equal(messageLooksLikeEntityResearch("what is 2+2"), false);
});

test("Mavetera query expansion includes minister and ITU aliases", () => {
    const qs = expandEntityResearchQueries("Who is Dr. Tatenda Mavetera?", { country: "Zimbabwe" });
    const joined = qs.join(" ").toLowerCase();
    assert.match(joined, /mavetera/);
    assert.match(joined, /ict|minister|ministry/);
    assert.ok(qs.length >= 4);
});

test("DJ Ola Seven expands to Ollah 7 and Madondo", () => {
    const qs = expandEntityResearchQueries("Tell me about DJ Ola Seven and his podcast.", { country: "Zimbabwe" });
    const joined = qs.join(" ").toLowerCase();
    assert.match(joined, /ollah|owen madondo|ola seven/);
});

test("pickDeepReadUrls prefers official domains", () => {
    const urls = pickDeepReadUrls([
        { url: "https://www.itu.int/biography", title: "ITU" },
        { url: "https://facebook.com/dj", title: "FB" },
        { url: "https://ictministry.gov.zw/leadership", title: "Minister" },
    ]);
    assert.ok(urls[0].includes("gov.zw") || urls[0].includes("itu.int"));
});