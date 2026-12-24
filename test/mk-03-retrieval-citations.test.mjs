/**
 * MK-03 — citations + getAuthorizedKnowledge
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import { knowledgeCitationRef, formatKnowledgeSourcesBlock } from "../services/users/personalKnowledgeCitations.js";
import { getAuthorizedKnowledge } from "../services/users/personalKnowledgeRetrievalService.js";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
} from "../services/users/personalKnowledgeDocumentService.js";
import { executePersonalSarahTool } from "../services/sarah/personal/personalSarahTools.js";
import { clearPersonalKnowledgeDocumentPipelineForTests } from "../services/users/personalKnowledgeDocumentPipeline.js";
import { clearPersonalKnowledgeProcessingForTests } from "../services/users/personalKnowledgeProcessingService.js";
import { clearPersonalKnowledgeChunksForTests } from "../services/users/personalKnowledgeChunkService.js";

clearPersonalKnowledgeDocumentPipelineForTests();
clearPersonalKnowledgeProcessingForTests();
clearPersonalKnowledgeChunksForTests();

const uid = "u-mk03-cite";
const ctx = { uid };

const up = createPersonalKnowledgeDocumentUpload(uid, {
    fileName: "cv.txt",
    mimeType: "text/plain",
    byteLength: 40,
});
const doc = await completePersonalKnowledgeDocumentUpload(
    uid,
    up.uploadId,
    up.token,
    Buffer.from("Certified mine manager — Rustenburg platinum.", "utf8")
);

const ref = knowledgeCitationRef({ kind: "chunk", docId: doc.docId, chunkIndex: 0, fileName: "cv.txt" });
assert.ok(ref.startsWith("doc:"));

const bundle = await getAuthorizedKnowledge(uid, "Rustenburg", { limit: 3 });
assert.ok(bundle.citations.length >= 1);
assert.ok(bundle.sourcesBlock.includes("Sources"));

const search = await executePersonalSarahTool("searchMyKnowledge", ctx, { query: "platinum Rustenburg" });
assert.ok(search.message.includes("Sources (My Knowledge)"));
assert.ok(search.data.citations?.length);

console.log("mk-03-retrieval-citations.test.mjs OK");