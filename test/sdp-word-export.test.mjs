/**
 * SDP — Word export helper.
 */
import assert from "node:assert/strict";
import { markdownToWordHtml, wordFileNameFromTitle } from "../services/sarah/document/sdpWordExport.js";

const html = markdownToWordHtml("Test Doc", "## Intro\n\nHello world.");
assert.match(html, /<h2>Intro<\/h2>/);
assert.match(html, /Hello world/);
assert.equal(wordFileNameFromTitle("My Proposal"), "my-proposal.doc");

console.log("sdp-word-export: ok");