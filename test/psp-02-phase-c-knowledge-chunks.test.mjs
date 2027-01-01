/**
 * PSP-02 Phase C — document chunk index + semantic-lite search.
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
    searchKnowledgeDocuments,
} from "../services/users/personalKnowledgeDocumentService.js";
import { clearPersonalKnowledgeChunksForTests, splitTextIntoChunks } from "../services/users/personalKnowledgeChunkService.js";
import { executePersonalSarahTool } from "../services/sarah/personal/personalSarahTools.js";

clearPersonalKnowledgeChunksForTests();

const chunks = splitTextIntoChunks("Alpha beta gamma. " + "delta epsilon zeta. ".repeat(120));
assert.ok(chunks.length >= 1);

const uid = "u-psp02-c";
const ctx = { uid, consumerProfile: { preferredName: "Spencer" } };

const paragraph =
    "Spencer is a mining engineer with experience in platinum operations near Rustenburg. " +
    "He completed mechanical engineering studies and later moved into project leadership.";

const up = createPersonalKnowledgeDocumentUpload(uid, {
    fileName: "bio.txt",
    mimeType: "text/plain",
    byteLength: paragraph.length,
    sarahMayUse: true,
});
const doc = await completePersonalKnowledgeDocumentUpload(uid, up.uploadId, up.token, Buffer.from(paragraph, "utf8"));
assert.equal(doc.status, "ready");
assert.ok((doc.chunkCount || 0) >= 1);

const search = await searchKnowledgeDocuments(uid, "platinum Rustenburg", { limit: 4 });
assert.ok(search.matches.some((m) => m.fileName === "bio.txt"));
assert.ok(search.matches[0].matchKind === "chunk" || search.matches[0].snippet.includes("Rustenburg"));

const searchTool = await executePersonalSarahTool("searchMyKnowledge", ctx, { query: "platinum engineering" });
assert.ok(searchTool.message.includes("bio.txt") || searchTool.message.includes("Documents"));

console.log("psp-02-phase-c-knowledge-chunks.test.mjs OK");