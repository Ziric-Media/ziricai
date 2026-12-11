import test from "node:test";
import assert from "node:assert/strict";
import {
    PersonalSarahTurnUsageCollector,
    runWithPersonalSarahTurnUsage,
    completePersonalSarahTurnUsage,
    getPersonalSarahTurnUsageCollector,
} from "../services/sarah/personal/personalSarahTurnUsage.js";
import {
    clearPersonalSarahTurnUsageStoreForTests,
    getPersonalSarahTurnUsage,
    persistPersonalSarahTurnUsage,
} from "../services/sarah/personal/personalSarahTurnUsageStore.js";
import { estimateSarahCredits } from "../services/revenue/sarahCreditEstimator.js";

test("parseOpenAiUsage includes cached and reasoning tokens", () => {
    const parsed = PersonalSarahTurnUsageCollector.parseOpenAiUsage({
        prompt_tokens: 10_000,
        completion_tokens: 500,
        prompt_tokens_details: { cached_tokens: 4000 },
        completion_tokens_details: { reasoning_tokens: 120 },
    });
    assert.equal(parsed.inputTokens, 10_000);
    assert.equal(parsed.outputTokens, 500);
    assert.equal(parsed.cachedInputTokens, 4000);
    assert.equal(parsed.reasoningTokens, 120);
});

test("single model-call turn aggregates once", async () => {
    const turnId = "pturn_test_single";
    const { collector } = await runWithPersonalSarahTurnUsage({ turnId, uid: "u1", sessionId: "s1" }, async () => {
        const c = getPersonalSarahTurnUsageCollector();
        assert.ok(c);
        c.recordModelCall({
            model: "gpt-4o-mini",
            modelTier: "default",
            usage: { prompt_tokens: 8000, completion_tokens: 400 },
        });
    });
    const record = await completePersonalSarahTurnUsage({
        collector,
        outcome: "success",
        meteringFromOrchestrator: {
            inputTokens: 8000,
            outputTokens: 400,
            toolRounds: 0,
            model: "gpt-4o-mini",
            modelTier: "default",
        },
        creditsRecorded: estimateSarahCredits({
            inputTokens: 8000,
            outputTokens: 400,
            model: "gpt-4o-mini",
        }),
        dailyChatReserved: true,
    });
    assert.equal(record.modelCalls, 1);
    assert.equal(record.inputTokens, 8000);
    assert.equal(record.outcome, "success");
    assert.equal(record.creditsRecorded, true);
});

test("multi-round tool loop uses orchestrator metering for credits not double collector", async () => {
    const turnId = "pturn_test_tools";
    const { collector } = await runWithPersonalSarahTurnUsage({ turnId, uid: "u2" }, async () => {
        const c = getPersonalSarahTurnUsageCollector();
        c.recordModelCall({ model: "gpt-4o-mini", usage: { prompt_tokens: 20_000, completion_tokens: 200 } });
        c.recordToolRound();
        c.recordToolInvocation("searchOpenWeb", { success: true });
        c.recordToolInvocation("searchOpenWeb", { success: true });
        c.recordModelCall({ model: "gpt-4o-mini", usage: { prompt_tokens: 35_000, completion_tokens: 900 } });
    });
    const orchestratorMetering = {
        inputTokens: 55_000,
        outputTokens: 1100,
        toolRounds: 2,
        model: "gpt-4o-mini",
    };
    const est = estimateSarahCredits(orchestratorMetering);
    const record = await completePersonalSarahTurnUsage({
        collector,
        outcome: "success",
        meteringFromOrchestrator: orchestratorMetering,
        creditsRecorded: est,
        dailyChatReserved: true,
    });
    assert.equal(record.modelCalls, 2);
    assert.equal(record.toolRounds, 2);
    assert.equal(record.toolInvocations.searchOpenWeb, 2);
    assert.equal(record.creditsCalculated, est.credits);
    assert.equal(record.meteringSource, "orchestrator");
});

test("tool errors are counted", async () => {
    const { collector } = await runWithPersonalSarahTurnUsage({ turnId: "pturn_err", uid: "u3" }, async () => {
        const c = getPersonalSarahTurnUsageCollector();
        c.recordToolInvocation("readOpenWebPage", { success: false });
    });
    const record = await completePersonalSarahTurnUsage({
        collector,
        outcome: "partial",
        meteringFromOrchestrator: { inputTokens: 1000, outputTokens: 50, toolRounds: 1, model: "gpt-4o-mini" },
        creditsRecorded: null,
        dailyChatReserved: true,
    });
    assert.equal(record.toolErrors, 1);
});

test("missing usage metadata falls back to collector token sums", async () => {
    const { collector } = await runWithPersonalSarahTurnUsage({ turnId: "pturn_missing", uid: "u4" }, async () => {
        const c = getPersonalSarahTurnUsageCollector();
        c.recordModelCall({ model: "gpt-4o-mini", usage: null });
        c.recordModelCall({ model: "gpt-4o-mini", usage: { prompt_tokens: 5000, completion_tokens: 100 } });
    });
    const record = await completePersonalSarahTurnUsage({
        collector,
        outcome: "success",
        meteringFromOrchestrator: null,
        creditsRecorded: null,
        dailyChatReserved: false,
    });
    assert.equal(record.inputTokens, 5000);
    assert.equal(record.meteringSource, "collector");
});

test("duplicate persist prevents double ledger for same turnId", async () => {
    clearPersonalSarahTurnUsageStoreForTests();
    const row = {
        turnId: "pturn_dup",
        uid: "u5",
        outcome: "success",
        modelCalls: 1,
        inputTokens: 100,
        outputTokens: 10,
        creditsCalculated: 1,
    };
    const a = await persistPersonalSarahTurnUsage(row);
    const b = await persistPersonalSarahTurnUsage({ ...row, inputTokens: 999 });
    assert.equal(a.duplicate, undefined);
    assert.equal(b.duplicate, true);
    const loaded = await getPersonalSarahTurnUsage("u5", "pturn_dup");
    assert.equal(loaded.inputTokens, 100);
});

test("failed request records error outcome without credits", async () => {
    clearPersonalSarahTurnUsageStoreForTests();
    const { collector } = await runWithPersonalSarahTurnUsage({ turnId: "pturn_fail", uid: "u6" }, async () => {
        getPersonalSarahTurnUsageCollector()?.recordSearchEvent({
            origin: "prefetch",
            queryHash: "abc123",
            network: true,
            braveHit: true,
        });
    });
    const record = await completePersonalSarahTurnUsage({
        collector,
        outcome: "error",
        errorCode: "PERSONAL_SARAH_ERROR",
        creditsRecorded: null,
        dailyChatReserved: true,
    });
    assert.equal(record.outcome, "error");
    assert.equal(record.creditsRecorded, false);
    assert.equal(record.dailyChatReserved, true);
    assert.equal(record.searchCalls, 1);
    const stored = await getPersonalSarahTurnUsage("u6", "pturn_fail");
    assert.ok(stored);
});

test("reconcile credits against estimateSarahCredits for heavy turn", async () => {
    const metering = { inputTokens: 350_000, outputTokens: 4000, toolRounds: 12, model: "gpt-4o-mini" };
    const est = estimateSarahCredits(metering);
    const { collector } = await runWithPersonalSarahTurnUsage({ turnId: "pturn_heavy", uid: "u7" }, async () => {
        const c = getPersonalSarahTurnUsageCollector();
        c.recordModelCall({ model: "gpt-4o-mini", usage: { prompt_tokens: 200_000, completion_tokens: 2000 } });
        c.recordModelCall({ model: "gpt-4o-mini", usage: { prompt_tokens: 150_000, completion_tokens: 2000 } });
    });
    const record = await completePersonalSarahTurnUsage({
        collector,
        outcome: "success",
        meteringFromOrchestrator: metering,
        creditsRecorded: est,
        dailyChatReserved: true,
    });
    assert.equal(record.creditsCalculated, est.credits);
    assert.ok(record.creditsCalculated >= 100);
});