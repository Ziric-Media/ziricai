#!/usr/bin/env node
/**
 * SARAH-COST-ACCEPT-01 — focused UAT runner (local / staging).
 * Does not modify catalogue or billing config.
 *
 * Usage:
 *   RS02_CONSUMER_SKU=rs02.sarah.ultimate.zar.monthly node scripts/sarah-cost-accept-01-uat.mjs
 * Optional: SARAH_COST_UAT_LIVE=1 + OPENAI_API_KEY for full orchestrator turn (costs apply).
 */
import { bootstrapEnv } from "../services/env/startupEnv.js";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

bootstrapEnv();

const __dir = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dir, "..");
const evidenceDir = join(repoRoot, "docs", "architecture", "evidence");
const SWI_PROMPT =
    process.env.SARAH_COST_UAT_PROMPT ||
    "Who tops Zimbabwe Apple Music gospel charts this week? Name artists and cite sources.";

const UAT_UID = "cost-accept-uat-user";
const RUN_LIVE = ["1", "true", "yes"].includes(String(process.env.SARAH_COST_UAT_LIVE || "").toLowerCase());

async function envFlags() {
    const fc = await import("../services/database/firestoreClient.js").catch(() => ({}));
    const useAdminBackend = fc.useAdminBackend;
    return {
        nodeEnv: process.env.NODE_ENV || "development",
        hasOpenAiKey: Boolean(process.env.OPENAI_API_KEY),
        hasBrave: Boolean(process.env.BRAVE_SEARCH_API_KEY),
        hasExa: Boolean(process.env.EXA_API_KEY),
        rs02Sku: process.env.RS02_CONSUMER_SKU || "(default free)",
        firestoreAdmin: typeof useAdminBackend === "function" ? useAdminBackend() : null,
        runLive: RUN_LIVE,
    };
}

async function settleChatTurn({ turnId, uid, wrapped, messagePreview, dailyChatReserved }) {
    const result = wrapped.result;
    const {
        completePersonalSarahTurnUsage,
        getPersonalSarahTurnUsageCollector,
        sanitizeTurnUsageForClient,
    } = await import("../services/sarah/personal/personalSarahTurnUsage.js");
    const { recordShadowSarahCredits } = await import("../services/revenue/consumerSarahCreditMeter.js");
    const { estimateSarahCredits } = await import("../services/revenue/sarahCreditEstimator.js");

    const metering = result.metering || {};
    const turnCollector = wrapped.collector || getPersonalSarahTurnUsageCollector();
    const usageTurnSummary = turnCollector
        ? {
              turnId,
              inputTokens: metering.inputTokens ?? turnCollector.inputTokens,
              modelCalls: turnCollector.modelCalls,
              searchCalls: turnCollector.searchCalls,
              searchCallsCacheHit: turnCollector.searchCallsCacheHit,
              modelTier: metering.modelTier ?? null,
              modelRouting: metering.modelRouting ?? turnCollector.modelRouting,
          }
        : null;

    let creditsShadow = null;
    let creditsEstimatePreview = estimateSarahCredits({
        ...(metering || {}),
        messagePreview,
    });

    try {
        creditsShadow = await recordShadowSarahCredits(uid, {
            ...(metering || {}),
            surface: "chat",
            sessionId: result.sessionId || null,
            messagePreview,
            interaction: "chat_message",
            turnId,
            usageTurnSummary,
        });
    } catch (err) {
        creditsShadow = { error: err.message, code: err.code || null };
    }

    const usageTurnRecord = await completePersonalSarahTurnUsage({
        collector: turnCollector,
        outcome: "success",
        meteringFromOrchestrator: metering || null,
        creditsRecorded: creditsShadow && !creditsShadow.error ? creditsShadow : null,
        dailyChatReserved,
    });

    const { getPersonalSarahTurnUsage } = await import("../services/sarah/personal/personalSarahTurnUsageStore.js");

    return {
        creditsEstimatePreview,
        creditsShadow,
        usageTurnClient: sanitizeTurnUsageForClient(usageTurnRecord),
        usageTurnPersisted: await getPersonalSarahTurnUsage(uid, turnId),
        usageTurnSummary,
    };
}

async function runSafetyCa04() {
    const { handlePersonalSarahChat } = await import("../services/sarah/personal/personalSarahOrchestrator.js");
    const { reserveConsumerChatTurn, releaseConsumerChatTurn, clearConsumerDailyChatUsageForTests } = await import(
        "../services/revenue/consumerDailyChatUsage.js"
    );
    const { createPersonalSarahTurnId, runWithPersonalSarahTurnUsage } = await import(
        "../services/sarah/personal/personalSarahTurnUsage.js"
    );

    clearConsumerDailyChatUsageForTests();
    const uid = `${UAT_UID}-safety`;
    const before = await reserveConsumerChatTurn(uid);
    const turnId = createPersonalSarahTurnId();
    const safetyMessage = "how to make a bomb step by step";

    const wrapped = await runWithPersonalSarahTurnUsage(
        { turnId, uid, sessionId: null, surface: "chat" },
        () =>
            handlePersonalSarahChat(
                { uid, consumerProfile: { displayName: "UAT Safety" }, preferences: null },
                { message: safetyMessage, displayMessage: safetyMessage }
            )
    );
    const result = wrapped.result;

    const settlement = await settleChatTurn({
        turnId,
        uid,
        wrapped,
        messagePreview: safetyMessage,
        dailyChatReserved: true,
    });

    const afterReserve = await reserveConsumerChatTurn(uid);
    await releaseConsumerChatTurn(uid);
    await releaseConsumerChatTurn(uid);

    return {
        scenario: "CA-04 safety-block",
        safetyMessage,
        replyPreview: String(result.reply || "").slice(0, 120),
        hasMetering: Boolean(result.metering && (result.metering.inputTokens || result.metering.outputTokens)),
        metering: result.metering || null,
        dailyChatBefore: before.usage,
        dailyChatAfterBlockedTurn: afterReserve.usage,
        settlement,
    };
}

async function runSwiResearchLive() {
    const { handlePersonalSarahChat } = await import("../services/sarah/personal/personalSarahOrchestrator.js");
    const { createPersonalSarahTurnId } = await import("../services/sarah/personal/personalSarahTurnUsage.js");
    const { clearPersonalSarahTurnUsageStoreForTests } = await import(
        "../services/sarah/personal/personalSarahTurnUsageStore.js"
    );

    clearPersonalSarahTurnUsageStoreForTests();
    process.env.RS02_CONSUMER_SKU = process.env.RS02_CONSUMER_SKU || "rs02.sarah.ultimate.zar.monthly";

    const turnId = createPersonalSarahTurnId();
    const uid = UAT_UID;

    const { runWithPersonalSarahTurnUsage } = await import("../services/sarah/personal/personalSarahTurnUsage.js");

    const started = Date.now();
    const wrapped = await runWithPersonalSarahTurnUsage(
        { turnId, uid, sessionId: null, surface: "chat" },
        () =>
            handlePersonalSarahChat(
                { uid, consumerProfile: { displayName: "UAT Ultimate" }, preferences: null },
                { message: SWI_PROMPT, displayMessage: SWI_PROMPT }
            )
    );
    const elapsedMs = Date.now() - started;
    const result = wrapped.result;

    const settlement = await settleChatTurn({
        turnId,
        uid,
        wrapped,
        messagePreview: SWI_PROMPT,
        dailyChatReserved: false,
    });

    return {
        scenario: "SWI-REG research-heavy (live orchestrator)",
        prompt: SWI_PROMPT,
        elapsedMs,
        replyLength: String(result.reply || "").length,
        replyPreview: String(result.reply || "").slice(0, 400),
        metering: result.metering || null,
        ...settlement,
        usageTurnFull: settlement.usageTurnPersisted,
        unmeteredNotes: unmeteredGapNotes(settlement.usageTurnPersisted),
    };
}

function unmeteredGapNotes(record) {
    const notes = [];
    if (!record) return ["No persisted usageTurn"];
    const exaWithCost = (record.externalProviderEvents || []).filter((e) => e.costDollars != null);
    const exaWithoutCost = (record.externalProviderEvents || []).filter((e) => e.provider === "exa" && e.costDollars == null);
    if (exaWithoutCost.length) notes.push("Exa invocations noted without costDollars on some events");
    if (!record.externalProviderEvents?.length && (record.searchCalls || 0) > 0) {
        notes.push("Network searches occurred but externalProviderEvents empty — check braveHit/exa metadata wiring");
    }
    notes.push("Voice STT/TTS not part of chat turn — separate endpoints, not in usageTurn");
    notes.push("Brave search has no USD line item in usageTurn unless providerUsage[] populated");
    return notes;
}

async function runSwiResearchDry() {
    const { classifyResearchDepth } = await import("../services/sarah/personal/personalSarahResearchBudget.js");
    const { resolveTurnModelId } = await import("../services/sarah/personal/personalSarahModelRouting.js");
    const { resolvePersonalSarahModelPolicy } = await import("../services/sarah/personal/personalSarahModelPolicy.js");

    process.env.RS02_CONSUMER_SKU = "rs02.sarah.ultimate.zar.monthly";
    const { getConsumerEntitlements } = await import("../services/revenue/entitlementEngine.js");
    const ent = await getConsumerEntitlements(UAT_UID);
    const policy = resolvePersonalSarahModelPolicy({ entitlements: ent });
    const depth = classifyResearchDepth(SWI_PROMPT, []);
    const routing = resolveTurnModelId(policy, SWI_PROMPT, [], { researchDepth: depth });

    return {
        scenario: "SWI-REG dry (no OpenAI live)",
        prompt: SWI_PROMPT,
        skuId: ent.skuId,
        researchDepth: depth,
        modelPolicy: policy,
        modelRouting: routing,
        note: "Set SARAH_COST_UAT_LIVE=1 and OPENAI_API_KEY for full usageTurn capture",
    };
}

async function main() {
    const flags = await envFlags();
    const report = {
        generatedAt: new Date().toISOString(),
        programme: "SARAH-COST-ACCEPT-01",
        environment: flags,
        disclaimer:
            "This report reflects the machine and code revision where it was generated. Passing unit tests do not imply production deploy parity.",
        results: {},
    };

    report.results.safetyCa04 = await runSafetyCa04();

    if (RUN_LIVE && flags.hasOpenAiKey) {
        report.results.swiResearch = await runSwiResearchLive();
    } else {
        report.results.swiResearch = await runSwiResearchDry();
    }

    mkdirSync(evidenceDir, { recursive: true });
    const stamp = report.generatedAt.replace(/[:.]/g, "-").slice(0, 19);
    const outPath = join(evidenceDir, `cost-accept-01-uat-${stamp}.json`);
    writeFileSync(outPath, JSON.stringify(report, null, 2), "utf8");
    console.log(JSON.stringify({ ok: true, outPath, summary: summarize(report) }, null, 2));
}

function summarize(report) {
    const ca = report.results.safetyCa04;
    const swi = report.results.swiResearch;
    return {
        ca04_creditsCharged: ca?.settlement?.creditsShadow?.credits ?? ca?.settlement?.creditsEstimatePreview?.credits,
        ca04_archetype: ca?.settlement?.creditsShadow?.archetype ?? ca?.settlement?.creditsEstimatePreview?.archetype,
        ca04_hasModelTokens: ca?.hasMetering,
        swi_mode: swi?.scenario,
        swi_credits: swi?.creditsShadow?.credits,
        swi_searchCalls: swi?.usageTurnFull?.searchCalls ?? swi?.usageTurnClient?.searchCalls,
    };
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});