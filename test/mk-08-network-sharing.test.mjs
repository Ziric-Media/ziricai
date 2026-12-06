/**
 * MK-08 — consent-based My Knowledge share to Company Sarah.
 */
process.env.STORAGE_BACKEND = "memory";

import assert from "node:assert/strict";
import { upsertBusinessDirectoryEntry } from "../services/users/businessDirectoryService.js";
import { upsertKnowledgeSection } from "../services/users/personalKnowledgeService.js";
import {
    createKnowledgeShare,
    revokeKnowledgeShare,
    getActiveKnowledgeShareForCompany,
    buildNetworkSharedKnowledgeMessageBlock,
    clearKnowledgeSharesForTests,
} from "../services/users/personalKnowledgeShareService.js";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
} from "../services/users/personalKnowledgeDocumentService.js";
import { getAuthorizedKnowledge } from "../services/users/personalKnowledgeRetrievalService.js";
import { clearConsentGrantsForTests } from "../services/users/consentGrantService.js";
import { clearPersonalKnowledgeDocumentPipelineForTests } from "../services/users/personalKnowledgeDocumentPipeline.js";
import { clearPersonalKnowledgeProcessingForTests } from "../services/users/personalKnowledgeProcessingService.js";
import { clearPersonalKnowledgeChunksForTests } from "../services/users/personalKnowledgeChunkService.js";

clearKnowledgeSharesForTests();
clearConsentGrantsForTests();
clearPersonalKnowledgeDocumentPipelineForTests();
clearPersonalKnowledgeProcessingForTests();
clearPersonalKnowledgeChunksForTests();

const uid = "u-mk08-share";
const companyA = "co-educare-mk08";
const companyB = "co-other-mk08";

upsertBusinessDirectoryEntry(companyA, {
    displayName: "Educare Test",
    discoverability: "public",
    categories: ["education"],
});
upsertBusinessDirectoryEntry(companyB, {
    displayName: "Other Org",
    discoverability: "public",
    categories: ["professional"],
});

await upsertKnowledgeSection(uid, "career", {
    content: "Applicant holds MBA and seeks Grade 8 placement at Educare.",
    sarahMayUse: true,
});

const up = createPersonalKnowledgeDocumentUpload(uid, {
    fileName: "supporting.txt",
    mimeType: "text/plain",
    byteLength: 40,
});
const uploaded = await completePersonalKnowledgeDocumentUpload(
    uid,
    up.uploadId,
    up.token,
    Buffer.from("Learner transcript: mathematics distinction 2024.", "utf8")
);

const share = await createKnowledgeShare(uid, {
    companyId: companyA,
    sectionKeys: ["career"],
    docIds: [uploaded.docId],
    ttlHours: 48,
    label: "Educare admissions pack",
});

assert.equal(share.status, "active");
assert.ok(share.consentGrantId);

const active = await getActiveKnowledgeShareForCompany(uid, companyA);
assert.ok(active?.shareId === share.shareId);

const block = await buildNetworkSharedKnowledgeMessageBlock(uid, companyA, "Grade 8 MBA transcript");
assert.ok(block.includes("User-consented My Knowledge"));
assert.ok(block.toLowerCase().includes("mba") || block.includes("transcript"));

const noShare = await buildNetworkSharedKnowledgeMessageBlock(uid, companyB, "MBA");
assert.ok(noShare === null);

const scoped = await getAuthorizedKnowledge(uid, "MBA Grade 8", {
    sectionKeys: ["career"],
    docIds: [uploaded.docId],
    limit: 4,
});
assert.ok(scoped.citations.length >= 1);

await revokeKnowledgeShare(uid, share.shareId);
const after = await getActiveKnowledgeShareForCompany(uid, companyA);
assert.equal(after, null);

console.log("mk-08-network-sharing.test.mjs OK");