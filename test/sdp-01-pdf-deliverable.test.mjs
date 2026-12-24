/**
 * SDP-01 — PDF render, store, read, owner isolation.
 */
import assert from "node:assert/strict";
import { renderMarkdownDocumentPdf } from "../services/sarah/document/sdpPdfRenderer.js";
import {
    createPersonalSarahPdfDeliverable,
    readPersonalSarahDeliverablePdf,
    clearPersonalSarahDeliverablesForTests,
} from "../services/users/personalSarahDeliverableService.js";

process.env.STORAGE_BACKEND = "memory";

const markdown = `## Executive summary

This is a **test report** for Sarah Document Studio.

## Key findings (sourced facts)

- Point one about the market [1]
- Point two with supporting data [2]

## Assumptions and limitations

- Automated test sample only.

## Recommendations

Proceed with a phased pilot.`;

const sources = [
    { title: "Example source A", url: "https://example.com/report-a" },
    { title: "Example source B", url: "https://example.com/report-b" },
];

async function run() {
    clearPersonalSarahDeliverablesForTests();

    const pdf = await renderMarkdownDocumentPdf({
        title: "SDP Test Report",
        markdown,
        docType: "research_report",
        sources,
    });
    assert.ok(Buffer.isBuffer(pdf));
    assert.equal(pdf.subarray(0, 5).toString("latin1"), "%PDF-");
    assert.ok(pdf.length > 800);

    const created = await createPersonalSarahPdfDeliverable("uid-a", {
        title: "SDP Test Report",
        docType: "research_report",
        markdown,
        summary: "Automated SDP-01 acceptance sample.",
        sources,
    });
    assert.equal(created.status, "ready");
    assert.match(created.downloadPath, /^\/api\/personal-sarah\/deliverables\//);

    const { buffer, row } = await readPersonalSarahDeliverablePdf("uid-a", created.deliverableId);
    assert.equal(row.uid, "uid-a");
    assert.equal(buffer.subarray(0, 5).toString("latin1"), "%PDF-");

    let denied = false;
    try {
        await readPersonalSarahDeliverablePdf("uid-b", created.deliverableId);
    } catch (err) {
        denied = err.status === 404;
    }
    assert.ok(denied, "other uid must not read deliverable");

    const revised = await createPersonalSarahPdfDeliverable("uid-a", {
        title: "SDP Test Report (rev)",
        docType: "research_report",
        markdown: `${markdown}\n\n## Revision note\n\nUpdated section.`,
        parentDeliverableId: created.deliverableId,
        sources,
    });
    assert.equal(revised.version, 2);

    console.log("sdp-01-pdf-deliverable: ok");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});