/**
 * PSI-00 — system prompt includes accurate capability identity.
 */
import assert from "node:assert/strict";
import { buildPersonalSarahSystemPrompt } from "../services/sarah/personal/personalSarahContext.js";

const prompt = buildPersonalSarahSystemPrompt({
    firstName: "Spencer",
    country: "ZW",
    knowledgeDigest: null,
    memoryDigest: null,
});

assert.match(prompt, /Do \*\*not\*\* claim you are inherently worse/i);
assert.match(prompt, /queryPersonalActivity/i);
assert.match(prompt, /draftStructuredDocument/i);
assert.match(prompt, /savePersonalMemory/i);
assert.match(prompt, /voice notes/i);
assert.match(prompt, /Listen/i);
assert.doesNotMatch(prompt, /until PSI-07 is enabled/i);
assert.match(prompt, /not "coming soon"/i);
assert.match(prompt, /licensed professionals/i);
assert.match(prompt, /Can we talk like ChatGPT now/i);
assert.match(prompt, /Never.*advanced reasoning algorithms/i);
console.log("psi-00-capability-prompt.test.mjs OK");