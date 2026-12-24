#!/usr/bin/env node
/**
 * MK-03 — hybrid-lite retrieval benchmark (in-memory corpus).
 */
process.env.STORAGE_BACKEND = "memory";

import { performance } from "node:perf_hooks";
import { upsertKnowledgeSection } from "../services/users/personalKnowledgeService.js";
import {
    createPersonalKnowledgeDocumentUpload,
    completePersonalKnowledgeDocumentUpload,
} from "../services/users/personalKnowledgeDocumentService.js";
import { getAuthorizedKnowledge } from "../services/users/personalKnowledgeRetrievalService.js";
import { clearPersonalKnowledgeDocumentPipelineForTests } from "../services/users/personalKnowledgeDocumentPipeline.js";
import { clearPersonalKnowledgeProcessingForTests } from "../services/users/personalKnowledgeProcessingService.js";
import { clearPersonalKnowledgeChunksForTests } from "../services/users/personalKnowledgeChunkService.js";

clearPersonalKnowledgeDocumentPipelineForTests();
clearPersonalKnowledgeProcessingForTests();
clearPersonalKnowledgeChunksForTests();

const uid = "bench-mk03";

await upsertKnowledgeSection(uid, "education", {
    content: JSON.stringify({
        version: 1,
        data: { qualifications: "National Senior Certificate matric 2012", school: "Rustenburg High" },
    }),
    sarahMayUse: true,
});

async function uploadText(name, text) {
    const up = createPersonalKnowledgeDocumentUpload(uid, {
        fileName: name,
        mimeType: "text/plain",
        byteLength: text.length,
    });
    return completePersonalKnowledgeDocumentUpload(uid, up.uploadId, up.token, Buffer.from(text, "utf8"));
}

const cv = await uploadText(
    "cv.txt",
    "Spencer Gore — mining engineer. Fifteen years platinum operations near Rustenburg. Mechanical engineering N6."
);
const cert = await uploadText("certificate.txt", "Matric certificate: National Senior Certificate, mathematics and science.");
const plan = await uploadText(
    "business-plan.txt",
    "Retail venture: township general store. Year-one revenue target R2.4m. Focus FMCG and mobile money."
);

const cases = [
    { query: "qualifications matric", expectDocId: cert.docId, expectSection: "education" },
    { query: "Rustenburg platinum", expectDocId: cv.docId },
    { query: "retail business revenue", expectDocId: plan.docId },
    { query: "career engineer", expectDocId: cv.docId },
];

let hits = 0;
const latencies = [];

for (const tc of cases) {
    const t0 = performance.now();
    const bundle = await getAuthorizedKnowledge(uid, tc.query, { limit: 3 });
    latencies.push(performance.now() - t0);

    const top = bundle.citations.slice(0, 3);
    const ok =
        (tc.expectDocId && top.some((c) => c.docId === tc.expectDocId)) ||
        (tc.expectSection && top.some((c) => c.sectionKey === tc.expectSection));
    if (ok) hits += 1;
    else {
        console.warn(`MISS: "${tc.query}" → got ${top.map((c) => c.ref).join(", ")}`);
    }
}

const precisionAt3 = hits / cases.length;
const p95 = latencies.sort((a, b) => a - b)[Math.floor(latencies.length * 0.95)] || latencies[0];

console.log(JSON.stringify({ precisionAt3, p95Ms: Math.round(p95), cases: cases.length, mode: "hybrid-lite" }, null, 2));

if (precisionAt3 < 0.8) {
    console.error("Benchmark below 80% Precision@3 — consider embedding pilot.");
    process.exitCode = 1;
}