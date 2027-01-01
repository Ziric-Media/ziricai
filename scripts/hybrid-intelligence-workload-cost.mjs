#!/usr/bin/env node
/**
 * Representative Sarah workloads — before/after hybrid routing cost simulation (no live API).
 * Run: node scripts/hybrid-intelligence-workload-cost.mjs
 */
import { estimateChatCostUsd } from "../services/ai/hybridModelCatalog.js";
import {
    resolveHybridModelRoute,
    HYBRID_MODULE,
    resolveCompanySarahModelRoute,
} from "../services/ai/hybridModelRouter.js";
import { INTELLIGENCE_TIER } from "../services/ai/hybridModelCatalog.js";

const workloads = [
    { name: "Personal — simple hi (premium user)", tokens: { in: 1200, out: 80 }, premium: true, message: "Hi Sarah" },
    {
        name: "Personal — deep charts research (premium)",
        tokens: { in: 18_000, out: 900 },
        premium: true,
        message: "Who tops Zimbabwe gospel charts this week?",
        researchDepth: "deep",
    },
    { name: "Company Finance — collections", tokens: { in: 9000, out: 500 }, finance: true, message: "collections cash flow" },
    {
        name: "Sarah News — 12 story rewrites (1 compile)",
        tokens: { in: 3500, out: 750 },
        count: 12,
        news: true,
    },
    {
        name: "Sarah Work — 3 step run (premium)",
        tokens: { in: 6000, out: 1200 },
        count: 3,
        premium: true,
        work: true,
        message: "Prepare comprehensive financial analysis report",
    },
];

function legacyModelForWorkload(w) {
    if (w.premium) return "gpt-4o";
    return "gpt-4o-mini";
}

function hybridModelForWorkload(w) {
    if (w.news) {
        return resolveHybridModelRoute({ module: HYBRID_MODULE.SARAH_NEWS, taskKind: "news_rewrite" });
    }
    if (w.work) {
        return resolveHybridModelRoute({
            module: HYBRID_MODULE.SARAH_WORK,
            taskKind: "work_draft",
            message: w.message,
            modelPolicy: { modelId: "gpt-4o", tier: w.premium ? "premium" : "default", maxCompletionTokens: 2048 },
        });
    }
    if (w.finance) {
        return resolveCompanySarahModelRoute({
            message: w.message,
            ctx: { financeSarah: true },
        });
    }
    return resolveHybridModelRoute({
        module: HYBRID_MODULE.PERSONAL_SARAH,
        taskKind: "chat_turn",
        message: w.message,
        researchDepth: w.researchDepth,
        modelPolicy: { modelId: "gpt-4o", tier: w.premium ? "premium" : "default", maxCompletionTokens: 2048 },
    });
}

let legacyTotal = 0;
let hybridTotal = 0;
const lines = [];

for (const w of workloads) {
    const n = w.count || 1;
    const legacyId = legacyModelForWorkload(w);
    const hybridRoute = hybridModelForWorkload(w);
    const legacyUsd =
        (estimateChatCostUsd({
            modelId: legacyId,
            inputTokens: w.tokens.in,
            outputTokens: w.tokens.out,
        }) || 0) * n;
    const hybridUsd =
        (estimateChatCostUsd({
            modelId: hybridRoute.modelId,
            inputTokens: w.tokens.in,
            outputTokens: w.tokens.out,
        }) || 0) * n;
    legacyTotal += legacyUsd;
    hybridTotal += hybridUsd;
    lines.push(
        `- ${w.name}: legacy ${legacyId} $${legacyUsd.toFixed(4)} → hybrid ${hybridRoute.modelId} (${hybridRoute.intelligenceTier}) $${hybridUsd.toFixed(4)}`
    );
}

const newsCompileBefore = 12 * (estimateChatCostUsd({ modelId: "gpt-4o-mini", inputTokens: 3500, outputTokens: 750 }) || 0);
const newsCompileAfterSame = newsCompileBefore;
const newsCompileAfterCacheHit = 0;

console.log("# Hybrid workload cost simulation\n");
console.log(lines.join("\n"));
console.log(`\n**Total representative text workload**\n- Before (always premium/mini naive): $${legacyTotal.toFixed(4)}`);
console.log(`- After hybrid routing: $${hybridTotal.toFixed(4)}`);
console.log(`- Delta: $${(hybridTotal - legacyTotal).toFixed(4)} (${((hybridTotal / legacyTotal - 1) * 100).toFixed(1)}%)`);
console.log("\n## Sarah News compile (12 LLM rewrites)");
console.log(`- Uncached compile: ~$${newsCompileBefore.toFixed(4)}`);
console.log(`- With fingerprint cache (all hits): ~$${newsCompileAfterCacheHit.toFixed(4)}`);
console.log("\n## Note");
console.log("Voice (Realtime / turn-based TTS / Whisper) not included — track separately via capabilityModule.");