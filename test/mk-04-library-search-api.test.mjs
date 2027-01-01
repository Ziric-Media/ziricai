/**
 * MK-04 — consumer search API uses getAuthorizedKnowledge
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getAuthorizedKnowledge } from "../services/users/personalKnowledgeRetrievalService.js";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
} from "../services/users/personalKnowledgeDocumentService.js";
import { clearPersonalKnowledgeDocumentPipelineForTests } from "../services/users/personalKnowledgeDocumentPipeline.js";
import { clearPersonalKnowledgeProcessingForTests } from "../services/users/personalKnowledgeProcessingService.js";
import { clearPersonalKnowledgeChunksForTests } from "../services/users/personalKnowledgeChunkService.js";

clearPersonalKnowledgeDocumentPipelineForTests();
clearPersonalKnowledgeProcessingForTests();
clearPersonalKnowledgeChunksForTests();

const routesSrc = readFileSync(new URL("../services/api/personalKnowledgeRoutes.js", import.meta.url), "utf8");
assert.ok(routesSrc.includes('"/api/personal-knowledge/search"'));
assert.ok(routesSrc.includes("getAuthorizedKnowledge"));

const uid = "u-mk04-lib";
const up = createPersonalKnowledgeDocumentUpload(uid, {
    fileName: "notes.txt",
    mimeType: "text/plain",
    byteLength: 24,
});
await completePersonalKnowledgeDocumentUpload(uid, up.uploadId, up.token, Buffer.from("MK-04 library search hit", "utf8"));

const bundle = await getAuthorizedKnowledge(uid, "library search", { limit: 4 });
assert.ok(bundle.citations.length >= 1);
assert.ok(bundle.sourcesBlock.includes("Sources"));

console.log("mk-04-library-search-api.test.mjs OK");