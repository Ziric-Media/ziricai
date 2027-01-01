/**
 * SDP-02 — templates, cover, markdown tables.
 */
import assert from "node:assert/strict";
import { markdownToLayoutBlocks } from "../services/sarah/document/sdpMarkdownBlocks.js";
import { resolveSdpDocumentTemplate } from "../services/sarah/document/sdpDocumentTemplates.js";
import { renderMarkdownDocumentPdf } from "../services/sarah/document/sdpPdfRenderer.js";

const tableMd = `# Overview

Budget summary:

| Item | Q1 (ZAR) | Q2 (ZAR) |
| --- | ---: | ---: |
| Staff | 120000 | 125000 |
| Marketing | 18000 | 22000 |

## Next steps

Proceed with pilot.`;

async function run() {
    const blocks = markdownToLayoutBlocks(tableMd);
    const table = blocks.find((b) => b.type === "table");
    assert.ok(table, "expected table block");
    assert.deepEqual(table.headers, ["Item", "Q1 (ZAR)", "Q2 (ZAR)"]);
    assert.equal(table.rows.length, 2);

    const proposalTpl = resolveSdpDocumentTemplate("proposal");
    assert.equal(proposalTpl.cover, true);
    assert.equal(proposalTpl.confidentiality, true);

    const letterTpl = resolveSdpDocumentTemplate("letter");
    assert.equal(letterTpl.cover, false);

    const pdf = await renderMarkdownDocumentPdf({
        title: "Sponsorship Proposal",
        docType: "proposal",
        preparedFor: "Example Sponsor Ltd",
        markdown: tableMd,
    });
    assert.equal(pdf.subarray(0, 5).toString("latin1"), "%PDF-");
    assert.ok(pdf.length > 2000, "proposal with cover + table should be sizable");

    console.log("sdp-02-templates: ok");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});