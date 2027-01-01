/**
 * SDP-03 — client payload enrichment (page count, template label).
 */
import assert from "node:assert/strict";
import { countPdfPages } from "../services/sarah/document/sdpPdfMetrics.js";
import {
    createPersonalSarahPdfDeliverable,
    enrichDeliverableForClient,
    clearPersonalSarahDeliverablesForTests,
} from "../services/users/personalSarahDeliverableService.js";
import { renderMarkdownDocumentPdf } from "../services/sarah/document/sdpPdfRenderer.js";

process.env.STORAGE_BACKEND = "memory";

async function run() {
    clearPersonalSarahDeliverablesForTests();

    const pdf = await renderMarkdownDocumentPdf({
        title: "Hub Test",
        docType: "proposal",
        markdown: "## Section\n\nBody text.",
    });
    const pages = countPdfPages(pdf);
    assert.ok(pages >= 1);

    const created = await createPersonalSarahPdfDeliverable("uid-hub", {
        title: "Hub Test",
        docType: "proposal",
        markdown: "## Section\n\nBody text.",
        summary: "Test doc",
    });
    assert.equal(created.templateLabel, "Proposal");
    assert.ok(created.pageCount >= 1);
    assert.ok(created.pagesLabel);
    assert.ok(created.fileSizeLabel);
    assert.ok(created.createdAtDisplay);
    assert.ok(created.markdownPreview?.includes("Section"));
    assert.ok(created.wordDownloadPath?.includes("/word"));

    const enriched = enrichDeliverableForClient({
        deliverableId: created.deliverableId,
        docType: "company_profile",
        title: "X",
        byteLength: 2048,
        pageCount: 3,
        createdAt: created.createdAt,
    });
    assert.equal(enriched.templateLabel, "Company Profile");

    console.log("sdp-03-documents-hub: ok");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});