import test from "node:test";
import assert from "node:assert/strict";
import { HYBRID_MODULE } from "../services/ai/hybridModelRouter.js";
import { INTELLIGENCE_TIER } from "../services/ai/hybridModelCatalog.js";
import {
    PersonalSarahTurnUsageCollector,
    runWithPersonalSarahTurnUsage,
    recordPersonalSarahModelCall,
    sanitizeTurnUsageForClient,
} from "../services/sarah/personal/personalSarahTurnUsage.js";

test("sanitizeTurnUsageForClient exposes HYBRID-03 attribution fields", () => {
    const collector = new PersonalSarahTurnUsageCollector({
        turnId: "pturn_test",
        uid: "uid_test",
        sessionId: "sess_1",
        surface: "chat",
    });
    collector.intelligenceTier = INTELLIGENCE_TIER.ECONOMY;
    collector.capabilityModule = HYBRID_MODULE.PERSONAL_SARAH;
    collector.modelRouting = "economy_simple_turn";
    collector.recordModelCall({
        model: "gpt-4o-mini",
        modelTier: "standard",
        usage: { prompt_tokens: 120, completion_tokens: 40 },
        round: 0,
        capabilityModule: HYBRID_MODULE.PERSONAL_SARAH,
    });
    const record = collector.finalize({ outcome: "success" });
    const client = sanitizeTurnUsageForClient(record);
    assert.equal(client.intelligenceTier, INTELLIGENCE_TIER.ECONOMY);
    assert.equal(client.capabilityModule, HYBRID_MODULE.PERSONAL_SARAH);
    assert.equal(client.model, "gpt-4o-mini");
    assert.equal(client.modelCalls, 1);
    assert.equal(client.modelCallDetails.length, 1);
    assert.equal(client.modelCallDetails[0].model, "gpt-4o-mini");
    assert.equal(client.modelCallDetails[0].capabilityModule, HYBRID_MODULE.PERSONAL_SARAH);
    assert.equal(client.inputTokens, 120);
    assert.equal(client.outputTokens, 40);
    assert.ok(typeof client.estimatedProviderCostUsd === "number");
    assert.ok(client.estimatedProviderCostUsd > 0);
    assert.equal(client.uid, undefined);
});

test("multiple model calls accumulate tokens and USD estimate from call details", () => {
    const collector = new PersonalSarahTurnUsageCollector({
        turnId: "pturn_multi2",
        uid: "u1",
    });
    collector.capabilityModule = HYBRID_MODULE.SARAH_LEARNING;
    collector.recordModelCall({
        model: "gpt-4o-mini",
        usage: { prompt_tokens: 50, completion_tokens: 10 },
        round: 0,
    });
    collector.recordModelCall({
        model: "gpt-4o",
        usage: { prompt_tokens: 200, completion_tokens: 80 },
        round: 1,
    });
    const record = collector.finalize({ outcome: "success" });
    assert.equal(record.modelCalls, 2);
    assert.equal(record.inputTokens, 250);
    assert.equal(record.outputTokens, 90);
    assert.equal(record.capabilityModule, HYBRID_MODULE.SARAH_LEARNING);
    assert.equal(record.modelCallDetails[0].model, "gpt-4o-mini");
    assert.equal(record.modelCallDetails[1].model, "gpt-4o");
    assert.ok(record.estimatedProviderCostUsd > 0);
});

test("recordPersonalSarahModelCall attaches to async turn context", async () => {
    const wrapped = await runWithPersonalSarahTurnUsage(
        { turnId: "pturn_ctx", uid: "u1", sessionId: "s1", surface: "learning" },
        async () => {
            recordPersonalSarahModelCall({
                model: "gpt-4o-mini",
                usage: { prompt_tokens: 10, completion_tokens: 5 },
                capabilityModule: HYBRID_MODULE.SARAH_LEARNING,
            });
        }
    );
    wrapped.collector.capabilityModule = HYBRID_MODULE.SARAH_LEARNING;
    const record = wrapped.collector.finalize({ outcome: "success" });
    assert.equal(record.modelCalls, 1);
    assert.equal(record.modelCallDetails[0].capabilityModule, HYBRID_MODULE.SARAH_LEARNING);
});