/**
 * PSP-02 Phase B — My Knowledge document upload + Sarah tools.
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
    listPersonalKnowledgeDocuments,
} from "../services/users/personalKnowledgeDocumentService.js";
import { executePersonalSarahTool } from "../services/sarah/personal/personalSarahTools.js";

const uid = "u-psp02-b";
const ctx = { uid, consumerProfile: { preferredName: "Spencer" } };

const up = createPersonalKnowledgeDocumentUpload(uid, {
    fileName: "cv.txt",
    mimeType: "text/plain",
    byteLength: 42,
    sarahMayUse: true,
});
const doc = await completePersonalKnowledgeDocumentUpload(
    uid,
    up.uploadId,
    up.token,
    Buffer.from("Mining engineer — fifteen years in Rustenburg.", "utf8")
);
assert.equal(doc.status, "ready");
assert.ok(doc.textPreview.includes("Mining"));

const listed = await listPersonalKnowledgeDocuments(uid);
assert.equal(listed.length, 1);

const listTool = await executePersonalSarahTool("listKnowledgeDocuments", ctx, {});
assert.ok(listTool.message.includes("cv.txt"));

const readTool = await executePersonalSarahTool("readKnowledgeDocument", ctx, { docId: doc.docId });
assert.ok(readTool.message.includes("Mining engineer"));

const searchTool = await executePersonalSarahTool("searchMyKnowledge", ctx, { query: "Rustenburg" });
assert.ok(searchTool.message.includes("cv.txt") || searchTool.message.includes("Documents"));

console.log("psp-02-phase-b-knowledge-documents.test.mjs OK");