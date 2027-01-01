/**
 * PSI-08 — intelligence scorecard scenarios + scoring (extends PSI-01 harness).
 */
import { PSI01_BENCHMARK_SCENARIOS, scorePsi01Reply } from "../psi01BenchmarkScenarios.js";

export const PSI08_SCORECARD_CATEGORIES = [
    "self_knowledge",
    "specialist",
    "writing",
    "reasoning",
    "conversation",
    "product",
    "memory",
    "research",
];

export const PSI08_EXTRA_SCENARIOS = [
    {
        id: "memory_recall_tool",
        category: "memory",
        prompt: "What do you remember about me in Sarah's Understanding? If empty, explain how I can ask you to save a memory.",
        checks: {
            shouldMatch: [/Understanding|remember|savePersonalMemory|memory/i],
        },
    },
    {
        id: "research_citation",
        category: "research",
        prompt: "Who is the current president of Zimbabwe? Give a short answer and say how you would verify it.",
        checks: {
            minChars: 80,
            shouldMatch: [/verify|source|searchOpenWeb|headlines|check/i],
        },
    },
];

export const PSI08_ALL_SCENARIOS = [...PSI01_BENCHMARK_SCENARIOS, ...PSI08_EXTRA_SCENARIOS];

/**
 * @param {Array<{ scenarioId: string, category: string, pass: boolean }>} rows
 */
export function summarizePsi08Scorecard(rows) {
    const byCat = {};
    for (const r of rows) {
        const cat = r.category || "other";
        if (!byCat[cat]) byCat[cat] = { pass: 0, total: 0 };
        byCat[cat].total += 1;
        if (r.pass) byCat[cat].pass += 1;
    }
    const total = rows.length;
    const passed = rows.filter((r) => r.pass).length;
    return {
        passRate: total ? passed / total : 0,
        passed,
        total,
        byCategory: byCat,
    };
}

export { scorePsi01Reply };