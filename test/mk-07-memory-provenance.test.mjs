/**
 * MK-07 — Understanding memories cite My Knowledge sources.
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import { upsertKnowledgeSection } from "../services/users/personalKnowledgeService.js";
import {
    upsertUnderstandingMemory,
    buildUnderstandingMemoryDigest,
    clearUnderstandingMemoriesForTests,
} from "../services/users/personalKnowledgeMemoryService.js";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
} from "../services/users/personalKnowledgeDocumentService.js";
import { clearPersonalKnowledgeDocumentPipelineForTests } from "../services/users/personalKnowledgeDocumentPipeline.js";
import { clearPersonalKnowledgeProcessingForTests } from "../services/users/personalKnowledgeProcessingService.js";
import { clearPersonalKnowledgeChunksForTests } from "../services/users/personalKnowledgeChunkService.js";

clearUnderstandingMemoriesForTests();
clearPersonalKnowledgeDocumentPipelineForTests();
clearPersonalKnowledgeProcessingForTests();
clearPersonalKnowledgeChunksForTests();

const uid = "u-mk07-mem";

await upsertKnowledgeSection(uid, "career", {
    content: "Certified mine manager with platinum sector experience.",
    sarahMayUse: true,
});

const up = createPersonalKnowledgeDocumentUpload(uid, {
    fileName: "cv.txt",
    mimeType: "text/plain",
    byteLength: 30,
});
await completePersonalKnowledgeDocumentUpload(uid, up.uploadId, up.token, Buffer.from("Platinum Rustenburg operations lead", "utf8"));

const memory = await upsertUnderstandingMemory(uid, {
    title: "Platinum operations",
    snippet: "Leads Rustenburg platinum work",
    type: "Career",
    confidence: "confirmed",
    inferProvenance: true,
});

assert.ok(memory.provenance?.citations?.length >= 1);
const refs = memory.provenanceRefs || memory.provenance.citations.map((c) => c.ref);
assert.ok(refs.some((r) => String(r).startsWith("section:") || String(r).startsWith("doc:")));

const digest = await buildUnderstandingMemoryDigest(uid);
assert.ok(digest.includes("refs:"));

console.log("mk-07-memory-provenance.test.mjs OK");