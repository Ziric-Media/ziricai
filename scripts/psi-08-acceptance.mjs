#!/usr/bin/env node
/**
 * PSI-08 — run unit scorecard tests (no API key required).
 * Optional live benchmark: --live (needs OPENAI_API_KEY)
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const unitTests = [
    "test/psi-00-capability-prompt.test.mjs",
    "test/psi-01-model-policy.test.mjs",
    "test/psi-01-scenarios.test.mjs",
    "test/psi-02-conversation.test.mjs",
    "test/psi-06-specialist.test.mjs",
    "test/psi-08-scorecard.test.mjs",
];

let failed = 0;
for (const rel of unitTests) {
    const r = spawnSync(process.execPath, [path.join(root, rel)], { stdio: "inherit", cwd: root });
    if (r.status !== 0) failed += 1;
}

if (process.argv.includes("--live")) {
    const bench = spawnSync(
        process.execPath,
        [path.join(root, "scripts/psi-01-intelligence-benchmark.mjs"), "--out", "docs/architecture/evidence/psi-08-live.json"],
        { stdio: "inherit", cwd: root, env: process.env }
    );
    if (bench.status !== 0) failed += 1;
}

if (failed) {
    console.error(`PSI-08 acceptance: ${failed} step(s) failed`);
    process.exit(1);
}
console.log("PSI-08 acceptance: all unit steps OK");