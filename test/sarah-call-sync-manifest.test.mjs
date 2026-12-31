/**
 * SC-01I — Sarah Call runtime files listed in prototype sync script.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const syncPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "../scripts/sync-sarah-app-ux-from-users.mjs"
);
const text = readFileSync(syncPath, "utf8");

for (const rel of [
    "js/sarah-call.mjs",
    "js/sarah-call-realtime-usage.mjs",
    "js/sarah-call-realtime-tools.mjs",
    "js/sarah-call-realtime-tool-events.mjs",
    "js/sarah-call-tool-allowlist.mjs",
    "css/sc-call.css",
]) {
    assert.ok(text.includes(`'${rel}'`), `sync script must copy ${rel}`);
}

console.log("sarah-call-sync-manifest.test.mjs OK");