/**
 * MK-02 — processing jobs + retry
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
    getPersonalKnowledgeProcessingJobForDoc,
    retryPersonalKnowledgeDocumentProcessing,
} from "../services/users/personalKnowledgeDocumentService.js";
import {
    clearPersonalKnowledgeDocumentPipelineForTests,
} from "../services/users/personalKnowledgeDocumentPipeline.js";
import { clearPersonalKnowledgeProcessingForTests } from "../services/users/personalKnowledgeProcessingService.js";
import { clearPersonalKnowledgeChunksForTests } from "../services/users/personalKnowledgeChunkService.js";

clearPersonalKnowledgeDocumentPipelineForTests();
clearPersonalKnowledgeProcessingForTests();
clearPersonalKnowledgeChunksForTests();

const uid = "u-mk02";

const up = createPersonalKnowledgeDocumentUpload(uid, {
    fileName: "notes.txt",
    mimeType: "text/plain",
    byteLength: 24,
});
const doc = await completePersonalKnowledgeDocumentUpload(uid, up.uploadId, up.token, Buffer.from("MK-02 job reliability test.", "utf8"));
assert.equal(doc.status, "ready");
assert.ok(doc.processingJobId);

const job = await getPersonalKnowledgeProcessingJobForDoc(uid, doc.docId);
assert.equal(job.status, "succeeded");
assert.ok((job.attempts || 0) >= 1);

const retry = await retryPersonalKnowledgeDocumentProcessing(uid, doc.docId);
assert.equal(retry.document.status, "ready");

console.log("mk-02-processing-reliability.test.mjs OK");