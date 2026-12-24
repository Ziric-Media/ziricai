import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { shouldRecoverDocumentPdfAfterApproval } from "../services/sarah/document/sdpChatDocumentRecovery.js";

describe("sdpChatDocumentRecovery", () => {
    it("triggers on go ahead after proposal outline", () => {
        const history = [
            { role: "user", content: "Write a business proposal for my bakery" },
            {
                role: "assistant",
                content: "Outline: Executive Summary, Mission, Financial Projections. I'll generate a PDF.",
            },
        ];
        assert.equal(
            shouldRecoverDocumentPdfAfterApproval("Go ahead.", history, []),
            true
        );
    });

    it("skips when produceDocumentPdf already succeeded", () => {
        const actions = [{ tool: "produceDocumentPdf", success: true }];
        assert.equal(
            shouldRecoverDocumentPdfAfterApproval("Go ahead.", [], actions),
            false
        );
    });
});