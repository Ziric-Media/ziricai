import test from "node:test";
import assert from "node:assert/strict";
import { classifyResearchDepth, PersonalSarahTurnResearchBudget } from "../services/sarah/personal/personalSarahResearchBudget.js";
import { isSimplePersonalSarahTurn, resolveTurnModelId } from "../services/sarah/personal/personalSarahModelRouting.js";
import { estimatePersonalSarahChatGateCredits } from "../services/revenue/personalSarahCreditEstimate.js";
import {
    capResearchPrefetchBlock,
    slimPriorToolMessages,
} from "../services/sarah/personal/personalSarahContextOptimizer.js";
import {
    releaseConsumerChatTurn,
    clearConsumerDailyChatUsageForTests,
    reserveConsumerChatTurn,
} from "../services/revenue/consumerDailyChatUsage.js";
import { attachTurnResearchBudget } from "../services/sarah/personal/personalSarahResearchBudget.js";
import { runWithPersonalSarahTurnUsage } from "../services/sarah/personal/personalSarahTurnUsage.js";

test("classifies deep research for chart questions", () => {
    assert.equal(classifyResearchDepth("Who tops Zimbabwe gospel charts this week?"), "deep");
});

test("research budget blocks excess network searches", () => {
    const b = new PersonalSarahTurnResearchBudget("light");
    assert.equal(b.tryConsumeNetworkSearch(), true);
    assert.equal(b.tryConsumeNetworkSearch(), true);
    assert.equal(b.tryConsumeNetworkSearch(), false);
    assert.equal(b.budgetBlockedSearches, 1);
});

test("premium simple greeting routes to economy model", () => {
    const policy = { modelId: "gpt-4o", tier: "premium", maxCompletionTokens: 2048 };
    const routed = resolveTurnModelId(policy, "Hi Sarah", [], { researchDepth: "light" });
    assert.equal(routed.routing, "economy_simple_turn");
    assert.notEqual(routed.modelId, "gpt-4o");
});

test("deep research keeps premium model", () => {
    const policy = { modelId: "gpt-4o", tier: "premium", maxCompletionTokens: 2048 };
    const routed = resolveTurnModelId(policy, "Who tops Zimbabwe charts?", [], { researchDepth: "deep" });
    assert.equal(routed.modelId, "gpt-4o");
});

test("chat gate estimate exceeds CHAT-TURN default for deep prompts", () => {
    const light = estimatePersonalSarahChatGateCredits("Hi");
    const deep = estimatePersonalSarahChatGateCredits("Who tops Zimbabwe Apple Music gospel charts?");
    assert.ok(deep.credits > light.credits);
});

test("prefetch block cap truncates long blocks", async () => {
    let capped = "";
    await runWithPersonalSarahTurnUsage({ turnId: "t", uid: "u" }, async () => {
        attachTurnResearchBudget("Hi", []);
        capped = capResearchPrefetchBlock("x".repeat(20_000));
    });
    assert.ok(capped.length < 20_000);
    assert.match(capped, /truncated/i);
});

test("slimPriorToolMessages shortens older tool payloads", () => {
    const messages = [
        { role: "system", content: "sys" },
        { role: "user", content: "hi" },
        { role: "assistant", tool_calls: [{}] },
        { role: "tool", content: "a".repeat(2000) },
        { role: "assistant", tool_calls: [{}] },
        { role: "tool", content: "b".repeat(2000) },
        { role: "assistant", tool_calls: [{}] },
        { role: "tool", content: "c".repeat(2000) },
    ];
    const slim = slimPriorToolMessages(messages);
    const toolBodies = slim.filter((m) => m.role === "tool").map((m) => m.content);
    assert.ok(toolBodies[0].includes("slimmed") || toolBodies[0].length < 2000);
    assert.ok(toolBodies[toolBodies.length - 1].length > 100);
});

test("releaseConsumerChatTurn decrements daily counter", async () => {
    clearConsumerDailyChatUsageForTests();
    const uid = "release-test";
    const r1 = await reserveConsumerChatTurn(uid);
    assert.equal(r1.usage, 1);
    const rel = await releaseConsumerChatTurn(uid);
    assert.equal(rel.released, true);
    assert.equal(rel.usage, 0);
});