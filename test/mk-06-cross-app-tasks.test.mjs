/**
 * MK-06 — Tasks & Study use getAuthorizedKnowledge
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import { createPersonalSarahTask } from "../services/sarah/personal/personalSarahTaskStore.js";
import { applyTaskIntelligence } from "../services/sarah/personal/personalSarahTaskIntelligence.js";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
} from "../services/users/personalKnowledgeDocumentService.js";
import { buildTaskChatKnowledgeBlock } from "../services/users/personalKnowledgeTaskContext.js";
import { clearPersonalKnowledgeDocumentPipelineForTests } from "../services/users/personalKnowledgeDocumentPipeline.js";
import { clearPersonalKnowledgeProcessingForTests } from "../services/users/personalKnowledgeProcessingService.js";
import { clearPersonalKnowledgeChunksForTests } from "../services/users/personalKnowledgeChunkService.js";

clearPersonalKnowledgeDocumentPipelineForTests();
clearPersonalKnowledgeProcessingForTests();
clearPersonalKnowledgeChunksForTests();

const uid = "u-mk06-task";

const up = createPersonalKnowledgeDocumentUpload(uid, {
    fileName: "business-plan.txt",
    mimeType: "text/plain",
    byteLength: 48,
});
const doc = await completePersonalKnowledgeDocumentUpload(
    uid,
    up.uploadId,
    up.token,
    Buffer.from("Solar microgrid rollout for Rustenburg industrial park.", "utf8")
);

const task = await createPersonalSarahTask(uid, {
    title: "Prepare proposal using business plan",
    notes: "Rustenburg solar",
    categoryId: "preparation",
    taskType: "research",
    sourceDocIds: [doc.docId],
    domain: "study",
    meta: { sarahStudy: true, subject: "energy project" },
});

const enriched = await applyTaskIntelligence(uid, task);
assert.ok(Array.isArray(enriched.sourceDocIds));
assert.ok(enriched.sourceDocIds.includes(doc.docId));
assert.ok(enriched.meta?.knowledgeSourcesBlock?.includes("Sources"));
assert.ok((enriched.meta?.knowledgeCitations || []).length >= 1);

const chatBlock = await buildTaskChatKnowledgeBlock(uid, enriched, "What does the business plan say about Rustenburg?");
assert.ok(chatBlock.includes("Authorized My Knowledge"));
assert.ok(chatBlock.toLowerCase().includes("rustenburg") || chatBlock.includes("Sources"));

console.log("mk-06-cross-app-tasks.test.mjs OK");