/**
 * SC-01I — Realtime call id parsing + session policy (no provider tools).
 */
import assert from "node:assert/strict";
import { extractOpenAiRealtimeCallId } from "../services/sarah/call/sarahCallRealtimeTeardown.js";
import { SARAH_CALL_PERSONAL_TOOLS } from "../services/sarah/call/sarahCallToolPolicy.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const realtimeSvc = readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), "../services/sarah/call/sarahCallRealtimeService.js"),
    "utf8"
);

assert.equal(
    extractOpenAiRealtimeCallId("https://api.openai.com/v1/realtime/calls/call_abc123"),
    "call_abc123"
);
assert.equal(extractOpenAiRealtimeCallId("call_xyz"), "call_xyz");
assert.equal(extractOpenAiRealtimeCallId(""), null);

assert.ok(SARAH_CALL_PERSONAL_TOOLS.length > 0);
assert.ok(!/tools\s*:/i.test(realtimeSvc), "Realtime session config must not enable provider tools");

console.log("sc-01i-realtime-teardown.test.mjs OK");