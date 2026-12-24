/**
 * MK-09 — security, isolation, permission gates, deletion cascade, task linkage.
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import { getAuthorizedKnowledge } from "../services/users/personalKnowledgeRetrievalService.js";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
    getPersonalKnowledgeDocument,
    patchPersonalKnowledgeDocument,
    deletePersonalKnowledgeDocument,
    searchKnowledgeDocuments,
} from "../services/users/personalKnowledgeDocumentService.js";
import { createPersonalSarahTask } from "../services/sarah/personal/personalSarahTaskStore.js";
import { applyTaskIntelligence } from "../services/sarah/personal/personalSarahTaskIntelligence.js";
import { clearPersonalKnowledgeDocumentPipelineForTests } from "../services/users/personalKnowledgeDocumentPipeline.js";
import { clearPersonalKnowledgeProcessingForTests } from "../services/users/personalKnowledgeProcessingService.js";
import { clearPersonalKnowledgeChunksForTests } from "../services/users/personalKnowledgeChunkService.js";
import { clearUnderstandingMemoriesForTests } from "../services/users/personalKnowledgeMemoryService.js";

clearPersonalKnowledgeDocumentPipelineForTests();
clearPersonalKnowledgeProcessingForTests();
clearPersonalKnowledgeChunksForTests();
clearUnderstandingMemoriesForTests();

const uidA = "u-mk09-owner";
const uidB = "u-mk09-other";

async function uploadText(uid, fileName, text) {
    const body = Buffer.from(text, "utf8");
    const up = createPersonalKnowledgeDocumentUpload(uid, {
        fileName,
        mimeType: "text/plain",
        byteLength: body.length,
    });
    return completePersonalKnowledgeDocumentUpload(uid, up.uploadId, up.token, body);
}

const cv = await uploadText(uidA, "cv.txt", "WORK EXPERIENCE: Senior analyst at Alpha Mining 2019-2024.");
const cert = await uploadText(uidA, "certificate.txt", "QUALIFICATION: BSc Mining Engineering with distinction.");
const plan = await uploadText(uidA, "business-plan.txt", "BUSINESS PLAN: Solar microgrid for Rustenburg industrial park.");

for (const doc of [cv, cert, plan]) {
    assert.equal(doc.status, "ready", `${doc.fileName} should be ready`);
}

const q1 = await getAuthorizedKnowledge(uidA, "qualifications mining engineering", { limit: 4 });
assert.ok(q1.citations.some((c) => c.docId === cert.docId || (c.snippet || "").includes("BSc")));

const leak = await getPersonalKnowledgeDocument(uidB, cv.docId);
assert.equal(leak, null, "cross-uid read must not return owner document");

const crossSearch = await getAuthorizedKnowledge(uidB, "Alpha Mining Senior analyst", { limit: 4 });
const hitOwnerDoc = (crossSearch.citations || []).some((c) =>
    [cv.docId, cert.docId, plan.docId].includes(c.docId)
);
assert.equal(hitOwnerDoc, false, "other user must not retrieve owner doc citations");

await patchPersonalKnowledgeDocument(uidA, plan.docId, { sarahMayUse: false });
const gated = await searchKnowledgeDocuments(uidA, "Rustenburg solar microgrid", { limit: 6 });
assert.ok(
    !gated.matches.some((m) => m.docId === plan.docId),
    "sarahMayUse off must exclude document from search"
);
await patchPersonalKnowledgeDocument(uidA, plan.docId, { sarahMayUse: true });

const task = await createPersonalSarahTask(uidA, {
    title: "Prepare proposal using business plan",
    notes: "Rustenburg solar",
    taskType: "research",
    sourceDocIds: [plan.docId],
});
const enriched = await applyTaskIntelligence(uidA, task);
assert.ok(enriched.sourceDocIds?.includes(plan.docId));
assert.ok((enriched.meta?.knowledgeCitations || []).length >= 1);

await deletePersonalKnowledgeDocument(uidA, plan.docId);
assert.equal(await getPersonalKnowledgeDocument(uidA, plan.docId), null);
const afterDelete = await searchKnowledgeDocuments(uidA, "Rustenburg industrial park", { limit: 6 });
assert.ok(!afterDelete.matches.some((m) => m.docId === plan.docId), "deleted doc must not appear in search");

console.log("mk-09-acceptance.test.mjs OK — isolation, sarahMayUse, task linkage, delete cascade");