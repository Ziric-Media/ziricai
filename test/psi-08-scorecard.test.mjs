import assert from "node:assert/strict";
import {
    PSI08_ALL_SCENARIOS,
    summarizePsi08Scorecard,
    scorePsi01Reply,
} from "../services/sarah/personal/psi/psi08Scorecard.js";

assert.ok(PSI08_ALL_SCENARIOS.length >= 8);

const summary = summarizePsi08Scorecard([
    { scenarioId: "a", category: "conversation", pass: true },
    { scenarioId: "b", category: "conversation", pass: false },
    { scenarioId: "c", category: "legal", pass: true },
]);
assert.equal(summary.passed, 2);
assert.equal(summary.total, 3);

const scored = scorePsi01Reply("I use My Knowledge and tools.", {
    shouldMatch: [/My Knowledge/i],
});
assert.equal(scored.pass, true);

console.log("psi-08-scorecard.test.mjs OK");