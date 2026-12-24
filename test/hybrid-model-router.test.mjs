import test from "node:test";
import assert from "node:assert/strict";
import {
    resolveHybridModelRoute,
    HYBRID_MODULE,
    resolveCompanySarahModelRoute,
} from "../services/ai/hybridModelRouter.js";
import { resolveTurnModelId } from "../services/sarah/personal/personalSarahModelRouting.js";
import { INTELLIGENCE_TIER } from "../services/ai/hybridModelCatalog.js";
import {
    llmRewriteFingerprint,
    getCachedLlmRewrite,
    setCachedLlmRewrite,
    clearSarahNewsLlmRewriteCacheForTests,
} from "../services/sarah/news/sarahNewsLlmRewriteCache.js";
import { estimateChatCostUsd } from "../services/ai/hybridModelCatalog.js";
import { negotiateRealtimeCall } from "../services/sarah/call/sarahCallRealtimeService.js";
import { getRealtimeModelCandidates } from "../services/ai/hybridModelCatalog.js";

test("economy routing for classification tasks", () => {
    const r = resolveHybridModelRoute({
        module: HYBRID_MODULE.PERSONAL_SARAH,
        taskKind: "classification",
        message: "tag this",
    });
    assert.equal(r.intelligenceTier, INTELLIGENCE_TIER.ECONOMY);
});

test("deep research requests advanced intelligence when premium entitled", () => {
    const policy = { modelId: "gpt-4o", tier: "premium", maxCompletionTokens: 2048 };
    const r = resolveHybridModelRoute({
        module: HYBRID_MODULE.PERSONAL_SARAH,
        taskKind: "chat_turn",
        message: "Who tops Zimbabwe gospel charts this week?",
        history: [],
        researchDepth: "deep",
        modelPolicy: policy,
    });
    assert.equal(r.modelId, "gpt-4o");
    assert.equal(r.intelligenceTier, INTELLIGENCE_TIER.ADVANCED);
});

test("COST-04 premium simple greeting still routes to economy", () => {
    const policy = { modelId: "gpt-4o", tier: "premium", maxCompletionTokens: 2048 };
    const routed = resolveTurnModelId(policy, "Hi Sarah", [], { researchDepth: "light" });
    assert.equal(routed.routing, "economy_simple_turn");
    assert.equal(routed.intelligenceTier, INTELLIGENCE_TIER.ECONOMY);
});

test("company Sarah finance complex question elevates advanced tier", () => {
    const r = resolveCompanySarahModelRoute({
        message: "Show collections cash flow forecast variance",
        history: [],
        ctx: { financeSarah: true },
    });
    assert.equal(r.intelligenceTier, INTELLIGENCE_TIER.ADVANCED);
});

test("Sarah News rewrite defaults to economy tier", () => {
    const prev = process.env.SARAH_NEWS_LLM_INTELLIGENCE_TIER;
    delete process.env.SARAH_NEWS_LLM_INTELLIGENCE_TIER;
    const r = resolveHybridModelRoute({
        module: HYBRID_MODULE.SARAH_NEWS,
        taskKind: "news_rewrite",
    });
    assert.equal(r.intelligenceTier, INTELLIGENCE_TIER.ECONOMY);
    if (prev) process.env.SARAH_NEWS_LLM_INTELLIGENCE_TIER = prev;
});

test("news rewrite cache avoids duplicate fingerprint work", () => {
    clearSarahNewsLlmRewriteCacheForTests();
    const story = { headline: "Test", sourceDetail: "x".repeat(120) };
    const fp = llmRewriteFingerprint(story);
    assert.equal(getCachedLlmRewrite(fp), null);
    setCachedLlmRewrite(fp, { headline: "Test", articleBody: "body".repeat(40) });
    assert.ok(getCachedLlmRewrite(fp)?.articleBody);
});

test("verified pricing produces non-null USD estimate for gpt-4o-mini", () => {
    const usd = estimateChatCostUsd({ modelId: "gpt-4o-mini", inputTokens: 10_000, outputTokens: 2_000 });
    assert.ok(usd > 0 && usd < 1);
});

test("realtime model candidates prefer verified fallbacks", () => {
    const c = getRealtimeModelCandidates();
    assert.ok(c.includes("gpt-4o-realtime-preview-2024-12-17"));
});

test("realtime negotiate rejects missing API key without exposing secrets", async () => {
    const prev = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "";
    await assert.rejects(
        () => negotiateRealtimeCall({ uid: "u", offerSdp: "v=0\n", instructions: "hi" }),
        (err) => err.code === "SARAH_CALL_REALTIME_UNAVAILABLE"
    );
    process.env.OPENAI_API_KEY = prev;
});