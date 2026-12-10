import test from "node:test";
import assert from "node:assert/strict";

const {
    expandLocalServiceQueries,
    messageLooksLikeLocalServiceDiscovery,
    pickLocalServiceDeepReadUrls,
    localServiceQuestionIsSensitive,
} = await import("../services/sarah/openWeb/localServiceQueryExpansion.js");

test("local service detects where/how much DNA Harare prompts", () => {
    const q = "where can i do DNA testing in Harare and how much does it cost?";
    assert.equal(messageLooksLikeLocalServiceDiscovery(q), true);
    assert.equal(localServiceQuestionIsSensitive(q), true);
});

test("follow-up places in Zimbabwe after DNA thread", () => {
    const blob = "where can i do DNA testing in Harare and how much does it cost?";
    assert.equal(messageLooksLikeLocalServiceDiscovery("Which places in zim can offer those services?", blob), true);
});

test("DNA Harare expansion includes named provider and regulator queries", () => {
    const { queries, sensitive, servicePackId } = expandLocalServiceQueries(
        "Where can I do DNA testing in Harare and how much does it cost?",
        { country: "Zimbabwe", city: "Harare" },
    );
    assert.equal(sensitive, true);
    assert.equal(servicePackId, "zw_dna_harare");
    const joined = queries.join(" ").toLowerCase();
    assert.match(joined, /dna|paternity/);
    assert.match(joined, /harare/);
    assert.match(joined, /global dna|expedite|dna hub|genetrack|biotech/);
    assert.match(joined, /health professions|hpa|medical laboratory/);
    assert.ok(queries.length >= 6);
});

test("pickLocalServiceDeepReadUrls prefers regulator and provider pages", () => {
    const urls = pickLocalServiceDeepReadUrls([
        { url: "https://facebook.com/somepage", title: "FB" },
        { url: "https://www.hpa.org.zw/facilities", title: "HPA DNA" },
        { url: "https://example.com/genetrack-zimbabwe-paternity-usd-290", title: "Price" },
    ]);
    assert.ok(urls[0].includes("hpa.org.zw") || urls[0].includes("genetrack"));
});