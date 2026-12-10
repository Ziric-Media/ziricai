#!/usr/bin/env node
/**
 * PSI-07 regression: Sarah Listen/voice API routes exist in mount + catalog + client.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { ROUTE_CATALOG } from "../services/api/routeRegistry.js";
import { PERSONAL_SARAH_VOICE_ROUTE_SPECS } from "../services/api/personalSarahRoutes.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogKeys = new Set(ROUTE_CATALOG.map((r) => `${r.method} ${r.path}`));

for (const spec of PERSONAL_SARAH_VOICE_ROUTE_SPECS) {
    const key = `${spec.method} ${spec.path}`;
    assert.ok(catalogKeys.has(key), `missing from ROUTE_CATALOG: ${key}`);
}

const liveBridge = fs.readFileSync(path.join(ROOT, "users/js/live-bridge.mjs"), "utf8");
assert.match(liveBridge, /isPersonalSarahVoiceApiPath/, "users/js/live-bridge must route voice to Railway API");
assert.match(liveBridge, /\/api\/personal-sarah\/voice\/speak/, "speakPersonalSarahText path");
assert.match(liveBridge, /voice\/pronunciation/, "VOX pronunciation API paths");

const routesSrc = fs.readFileSync(path.join(ROOT, "services/api/personalSarahRoutes.js"), "utf8");
assert.match(routesSrc, /mountPersonalSarahVoiceRoutes\(app\)/, "voice routes mounted from mountPersonalSarahRoutes");

console.log("✓ Personal Sarah voice routes: catalog, mount, and client wiring OK");