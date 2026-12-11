import test from "node:test";
import assert from "node:assert/strict";
import {
    hashOpenWebQuery,
    hashOpenWebUrl,
    PersonalSarahTurnEvidenceRegistry,
} from "../services/sarah/personal/personalSarahTurnEvidence.js";
import {
    getPersonalSarahTurnEvidenceRegistry,
    runWithPersonalSarahTurnUsage,
    completePersonalSarahTurnUsage,
    recordPersonalSarahSearchEvent,
    recordPersonalSarahPageEvent,
} from "../services/sarah/personal/personalSarahTurnUsage.js";

test("query and url hashes normalise consistently", () => {
    const a = hashOpenWebQuery("  Zimbabwe   Gospel Chart ");
    const b = hashOpenWebQuery("zimbabwe gospel chart");
    assert.equal(a, b);
    assert.equal(a.length, 16);
    const u1 = hashOpenWebUrl("https://Example.com/path/");
    const u2 = hashOpenWebUrl("https://example.com/path");
    assert.equal(u1, u2);
});

test("turn evidence registry stores and returns search payload", () => {
    const reg = new PersonalSarahTurnEvidenceRegistry();
    const h = hashOpenWebQuery("test query");
    const payload = { ok: true, resultCount: 1, results: [{ title: "T" }] };
    reg.storeSearchPayload(h, payload);
    assert.deepEqual(reg.getSearchPayload(h), payload);
    assert.equal(reg.getSearchPayload("missing"), null);
});

test("prefetch then tool duplicate search is tagged in usage turn", async () => {
    const turnId = "pturn_cost02_dedup";
    const q = "Zimbabwe Apple Music chart gospel";
    const qHash = hashOpenWebQuery(q);
    const { collector } = await runWithPersonalSarahTurnUsage({ turnId, uid: "u-cost02" }, async () => {
        const ev = getPersonalSarahTurnEvidenceRegistry();
        assert.ok(ev);
        const payload = { ok: true, query: q, resultCount: 2, results: [{ title: "A" }, { title: "B" }] };
        ev.storeSearchPayload(qHash, payload);
        recordPersonalSarahSearchEvent({
            origin: "prefetch",
            queryHash: qHash,
            prefetchKind: "music_intelligence",
            duplicate: false,
            cacheHit: false,
            network: true,
            braveHit: true,
        });
        const cached = ev.getSearchPayload(qHash);
        assert.ok(cached);
        recordPersonalSarahSearchEvent({
            origin: "tool",
            queryHash: qHash,
            duplicate: true,
            cacheHit: true,
            network: false,
        });
    });
    const record = await completePersonalSarahTurnUsage({
        collector,
        outcome: "success",
        meteringFromOrchestrator: { inputTokens: 1000, outputTokens: 100, toolRounds: 1, model: "gpt-4o-mini" },
        creditsRecorded: null,
        dailyChatReserved: true,
    });
    assert.equal(record.searchCallsPrefetch, 1);
    assert.equal(record.searchCallsTool, 1);
    assert.equal(record.searchCallsDuplicate, 1);
    assert.equal(record.searchCallsCacheHit, 1);
    assert.equal(record.evidenceSearchEntries, 1);
});

test("duplicate page extraction is tagged", async () => {
    const urlHash = hashOpenWebUrl("https://charts.example/zw/gospel");
    const { collector } = await runWithPersonalSarahTurnUsage({ turnId: "pturn_page", uid: "u2" }, async () => {
        const ev = getPersonalSarahTurnEvidenceRegistry();
        ev.storePagePayload(urlHash, { ok: true, excerpt: "chart row 1", url: "https://charts.example/zw/gospel" });
        recordPersonalSarahPageEvent({
            origin: "prefetch",
            urlHash,
            network: true,
            viaExa: false,
        });
        recordPersonalSarahPageEvent({
            origin: "tool",
            urlHash,
            duplicate: true,
            cacheHit: true,
            network: false,
        });
    });
    const record = await completePersonalSarahTurnUsage({
        collector,
        outcome: "success",
        dailyChatReserved: true,
    });
    assert.equal(record.pageExtractions, 2);
    assert.equal(record.pageExtractionsDuplicate, 1);
    assert.equal(record.pageExtractionsCacheHit, 1);
});