import test from "node:test";
import assert from "node:assert/strict";

const router = await import("../services/sarah/openWeb/openWebResearchRouter.js");

const {
    shouldInvokeExaSearch,
    webResultsLookIrrelevant,
    webResultsInsufficient,
    mergeSearchResults,
    readPageViaExa,
} = router;

test("Exa invoked for local/pricing query even when Brave returned rows", () => {
    process.env.EXA_API_KEY = "test-key-exa";
    const query = "How much is braiding in Harare?";
    const braveRows = [
        {
            source: "brave",
            title: "Culture of Zimbabwe",
            url: "https://example.com/culture",
            snippet: "Harare is the capital city with rich heritage.",
        },
        {
            source: "brave",
            title: "Travel guide",
            url: "https://example.com/travel",
            snippet: "Visit museums and parks in Harare.",
        },
    ];
    const d = shouldInvokeExaSearch(query, braveRows, {});
    assert.equal(d.invoke, true);
    assert.match(d.reason, /local_service|irrelevant|insufficient|pricing/);
});

test("Exa invoked for entity research when Brave snippets lack subject", () => {
    process.env.EXA_API_KEY = "test-key-exa";
    const query = "Who is Dr. Tatenda Mavetera?";
    const braveRows = [
        {
            source: "brave",
            title: "ICT in Africa overview",
            url: "https://example.com/ict",
            snippet: "Digital transformation trends across the continent.",
        },
    ];
    const d = shouldInvokeExaSearch(query, braveRows, { researchIntent: "entity" });
    assert.equal(d.invoke, true);
});

test("Exa invoked for music chart research intent", () => {
    process.env.EXA_API_KEY = "test-key-exa";
    const braveRows = [
        { source: "brave", title: "Zimbabwe music history", snippet: "Jah Prayzah career biography" },
    ];
    const d = shouldInvokeExaSearch("Who tops Zimbabwe charts this week?", braveRows, {
        researchIntent: "music_charts",
    });
    assert.equal(d.invoke, true);
    assert.equal(d.reason, "music_charts");
});

test("Exa invoked when prefetch requests deep retrieval", () => {
    process.env.EXA_API_KEY = "test-key-exa";
    const query = "What is the weather in Paris?";
    const braveRows = [
        { source: "brave", title: "Paris weather", url: "https://example.com/w", snippet: "Sunny 12C" },
        { source: "brave", title: "Paris forecast", url: "https://example.com/w2", snippet: "Rain tomorrow" },
    ];
    const d = shouldInvokeExaSearch(query, braveRows, { preferDeepRetrieval: true });
    assert.equal(d.invoke, true);
    assert.equal(d.reason, "deep_retrieval");
});

test("Exa skipped for simple query with sufficient on-topic Brave results", () => {
    process.env.EXA_API_KEY = "test-key-exa";
    const query = "Paris weather forecast today";
    const braveRows = [
        {
            source: "brave",
            title: "Paris weather today",
            url: "https://example.com/weather",
            snippet: "Paris weather forecast today sunny 14C",
        },
        {
            source: "brave",
            title: "Meteo Paris",
            url: "https://example.com/meteo",
            snippet: "Detailed Paris weather forecast today",
        },
    ];
    const d = shouldInvokeExaSearch(query, braveRows, {});
    assert.equal(d.invoke, false);
});

test("irrelevant detection flags pricing queries without price evidence", () => {
    const query = "Harare knotless braids price USD";
    const rows = [{ source: "brave", title: "Zimbabwe history", snippet: "Harare founded as Salisbury" }];
    assert.equal(webResultsLookIrrelevant(query, rows), true);
});

test("mergeSearchResults dedupes by URL and caps", () => {
    const merged = mergeSearchResults(
        [{ source: "brave", title: "A", url: "https://a.com", snippet: "1" }],
        [{ source: "exa", title: "A dup", url: "https://a.com", snippet: "2" }, { source: "exa", title: "B", url: "https://b.com", snippet: "3" }],
        2
    );
    assert.equal(merged.length, 2);
    assert.ok(merged.some((r) => String(r.url).includes("b.com")));
});

test("readPageViaExa rejects unsafe URLs before provider call", async () => {
    const prev = process.env.EXA_API_KEY;
    process.env.EXA_API_KEY = "test-key-exa";
    const out = await readPageViaExa("http://127.0.0.1/secret");
    assert.equal(out, null);
    process.env.EXA_API_KEY = prev;
});

const originalFetch = globalThis.fetch;

test("searchOpenWeb uses Brave when Exa unavailable", async () => {
    delete process.env.EXA_API_KEY;
    process.env.BRAVE_SEARCH_API_KEY = "test-brave";
    globalThis.fetch = async (url) => {
        const u = String(url);
        if (u.includes("api.search.brave.com")) {
            return {
                ok: true,
                async json() {
                    return { web: { results: [{ title: "Brave hit", url: "https://brave.example/", description: "desc" }] } };
                },
            };
        }
        if (u.includes("api.exa.ai")) {
            throw new Error("Exa should not be called");
        }
        if (u.includes("wikipedia.org")) {
            return { ok: true, async json() { return { query: { search: [] } }; } };
        }
        if (u.includes("duckduckgo.com")) {
            return { ok: true, async json() { return {}; } };
        }
        return { ok: true, async json() { return {}; } };
    };
    const { searchOpenWeb } = await import("../services/sarah/openWeb/openWebSearchService.js");
    const res = await searchOpenWeb("Paris weather forecast today", { maxResults: 4 });
    assert.equal(res.ok, true);
    assert.ok(res.providers.brave);
    assert.equal(res.providers.exaInvoked, false);
    globalThis.fetch = originalFetch;
    delete process.env.BRAVE_SEARCH_API_KEY;
});

test("searchOpenWeb supplements with Exa for local pricing when configured", async () => {
    process.env.EXA_API_KEY = "test-key-exa";
    process.env.BRAVE_SEARCH_API_KEY = "test-brave";
    globalThis.fetch = async (url, init) => {
        const u = String(url);
        if (u.includes("api.search.brave.com")) {
            return {
                ok: true,
                async json() {
                    return {
                        web: {
                            results: [
                                { title: "Harare guide", url: "https://guide.example/", description: "Tourism in Harare" },
                            ],
                        },
                    };
                },
            };
        }
        if (u.includes("api.exa.ai/search")) {
            return {
                ok: true,
                async json() {
                    return {
                        requestId: "exa-req-1",
                        costDollars: { total: 0.01 },
                        results: [
                            {
                                title: "Salon pricing Harare",
                                url: "https://salon.example/prices",
                                highlights: ["Knotless braids from USD 25"],
                                publishedDate: "2026-01-01T00:00:00Z",
                            },
                        ],
                    };
                },
            };
        }
        if (u.includes("wikipedia.org")) {
            return { ok: true, async json() { return { query: { search: [] } }; } };
        }
        if (u.includes("duckduckgo.com")) {
            return { ok: true, async json() { return {}; } };
        }
        return { ok: true, async json() { return {}; } };
    };
    const { searchOpenWeb } = await import("../services/sarah/openWeb/openWebSearchService.js");
    const res = await searchOpenWeb("How much is braiding in Harare?", { maxResults: 6 });
    assert.equal(res.ok, true);
    assert.equal(res.providers.exaInvoked, true);
    assert.ok(res.results.some((r) => r.source === "exa"));
    assert.ok(res.results.some((r) => r.source === "brave"));
    globalThis.fetch = originalFetch;
    delete process.env.EXA_API_KEY;
    delete process.env.BRAVE_SEARCH_API_KEY;
});

test("Exa HTTP failure does not break searchOpenWeb", async () => {
    process.env.EXA_API_KEY = "test-key-exa";
    process.env.BRAVE_SEARCH_API_KEY = "test-brave";
    globalThis.fetch = async (url) => {
        const u = String(url);
        if (u.includes("api.search.brave.com")) {
            return {
                ok: true,
                async json() {
                    return { web: { results: [{ title: "Hit", url: "https://b.example/", description: "x" }] } };
                },
            };
        }
        if (u.includes("api.exa.ai")) {
            return { ok: false, status: 500, async json() { return { error: "server error" }; } };
        }
        if (u.includes("wikipedia.org")) {
            return { ok: true, async json() { return { query: { search: [] } }; } };
        }
        if (u.includes("duckduckgo.com")) {
            return { ok: true, async json() { return {}; } };
        }
        return { ok: true, async json() { return {}; } };
    };
    const { searchOpenWeb } = await import("../services/sarah/openWeb/openWebSearchService.js");
    const res = await searchOpenWeb("Where can I do DNA testing in Harare?", { researchIntent: "local_service" });
    assert.equal(res.ok, true);
    assert.ok(res.providers.brave);
    assert.equal(res.providers.exaInvoked, true);
    globalThis.fetch = originalFetch;
    delete process.env.EXA_API_KEY;
    delete process.env.BRAVE_SEARCH_API_KEY;
});