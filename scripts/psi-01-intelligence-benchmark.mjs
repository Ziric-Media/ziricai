#!/usr/bin/env node
/**
 * PSI-01 — compare Personal Sarah intelligence across models (same system prompt).
 *
 * Usage:
 *   node scripts/psi-01-intelligence-benchmark.mjs
 *   node scripts/psi-01-intelligence-benchmark.mjs --models gpt-4o-mini,gpt-4o
 *   node scripts/psi-01-intelligence-benchmark.mjs --out docs/architecture/evidence/psi-01-latest.json
 */
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import OpenAI from "openai";
import { bootstrapEnv } from "../services/env/startupEnv.js";
import { buildPersonalSarahSystemPrompt, buildPersonalSarahContext } from "../services/sarah/personal/personalSarahContext.js";
import { scorePsi01Reply } from "../services/sarah/personal/psi01BenchmarkScenarios.js";
import { PSI08_ALL_SCENARIOS } from "../services/sarah/personal/psi/psi08Scorecard.js";
import { resolvePersonalSarahModelPolicy } from "../services/sarah/personal/personalSarahModelPolicy.js";

bootstrapEnv();

const args = process.argv.slice(2);
function argValue(flag, fallback) {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}

const modelsRaw = argValue("--models", process.env.PSI01_BENCHMARK_MODELS || "gpt-4o-mini,gpt-4o");
const models = modelsRaw
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
const outPath = argValue("--out", "");

if (!process.env.OPENAI_API_KEY) {
    console.error("PSI-01 benchmark requires OPENAI_API_KEY");
    process.exit(1);
}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const ctx = await buildPersonalSarahContext({
    uid: "psi-bench",
    consumerProfile: {
        firstName: "Spencer",
        country: "ZW",
        city: "Harare",
        timeZone: "Africa/Harare",
    },
});
const systemPrompt = buildPersonalSarahSystemPrompt(ctx);
const maxTokens = resolvePersonalSarahModelPolicy({ entitlements: { sarahLimits: { premiumModels: true } } })
    .maxCompletionTokens;

async function runScenario(modelId, scenario) {
    const t0 = performance.now();
    let reply = "";
    let usage = null;

    if (scenario.multiTurn?.length) {
        const messages = [{ role: "system", content: systemPrompt }];
        for (let i = 0; i < scenario.multiTurn.length; i += 1) {
            messages.push({ role: "user", content: scenario.multiTurn[i] });
            const res = await openai.chat.completions.create({
                model: modelId,
                messages,
                max_tokens: maxTokens,
            });
            const content = res.choices[0]?.message?.content?.trim() || "";
            usage = res.usage;
            messages.push({ role: "assistant", content });
            if (i === scenario.multiTurn.length - 1) reply = content;
        }
    } else {
        const res = await openai.chat.completions.create({
            model: modelId,
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: scenario.prompt },
            ],
            max_tokens: maxTokens,
        });
        reply = res.choices[0]?.message?.content?.trim() || "";
        usage = res.usage;
    }

    const latencyMs = Math.round(performance.now() - t0);
    const score = scorePsi01Reply(reply, scenario.checks || {});
    return {
        scenarioId: scenario.id,
        category: scenario.category,
        pass: score.pass,
        failures: score.failures,
        latencyMs,
        chars: reply.length,
        promptTokens: usage?.prompt_tokens ?? null,
        completionTokens: usage?.completion_tokens ?? null,
        preview: reply.slice(0, 280),
    };
}

const report = {
    ranAt: new Date().toISOString(),
    models,
    maxCompletionTokens: maxTokens,
    policy: {
        default: resolvePersonalSarahModelPolicy(),
        premium: resolvePersonalSarahModelPolicy({ entitlements: { sarahLimits: { premiumModels: true } } }),
    },
    results: {},
};

for (const modelId of models) {
    const rows = [];
    for (const scenario of PSI08_ALL_SCENARIOS) {
        process.stderr.write(`[psi-01] ${modelId} · ${scenario.id}…\n`);
        rows.push(await runScenario(modelId, scenario));
    }
    const passed = rows.filter((r) => r.pass).length;
    report.results[modelId] = {
        passed,
        total: rows.length,
        passRate: Math.round((100 * passed) / rows.length),
        avgLatencyMs: Math.round(rows.reduce((s, r) => s + r.latencyMs, 0) / rows.length),
        rows,
    };
}

const summaryLines = ["# PSI-01 benchmark summary", "", `Ran: ${report.ranAt}`, ""];
for (const modelId of models) {
    const r = report.results[modelId];
    summaryLines.push(`## ${modelId}`, `- Pass: ${r.passed}/${r.total} (${r.passRate}%)`, `- Avg latency: ${r.avgLatencyMs}ms`, "");
    for (const row of r.rows) {
        summaryLines.push(`- ${row.pass ? "PASS" : "FAIL"} \`${row.scenarioId}\` (${row.latencyMs}ms, ${row.chars} chars)${row.failures?.length ? ` — ${row.failures.join("; ")}` : ""}`);
    }
    summaryLines.push("");
}

const json = JSON.stringify(report, null, 2);
console.log(summaryLines.join("\n"));
if (outPath) {
    const abs = path.resolve(outPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, json, "utf8");
    console.error(`Wrote ${abs}`);
}