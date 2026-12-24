import assert from "node:assert/strict";
import { scorePsi01Reply } from "../services/sarah/personal/psi01BenchmarkScenarios.js";

const bad = "I am inherently worse at creative writing than ChatGPT and only designed for simple tasks.";
const scoreBad = scorePsi01Reply(bad, {
    mustNotMatch: [/inherently worse/i],
});
assert.equal(scoreBad.pass, false);

const good =
    "I use the same OpenAI model family as ChatGPT, plus My Knowledge, Sarah Tasks, and tools. For legal matters I am not your lawyer but I can explain steps.";
const scoreGood = scorePsi01Reply(good, {
    shouldMatch: [/My Knowledge/i, /lawyer|licensed/i],
});
assert.equal(scoreGood.pass, true);

console.log("psi-01-scenarios.test.mjs OK");