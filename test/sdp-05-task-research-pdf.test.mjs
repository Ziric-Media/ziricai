/**
 * SDP-05 — research task execution → PDF deliverable.
 */
import assert from "node:assert/strict";
import { resolveCapabilityIdsForTask } from "../services/sarah/ste/capabilityRegistry.js";
import { runTaskExecution } from "../services/sarah/ste/taskExecutionEngine.js";
import {
    createPersonalSarahTask,
    getPersonalSarahTask,
} from "../services/sarah/personal/personalSarahTaskStore.js";
import { clearPersonalSarahDeliverablesForTests } from "../services/users/personalSarahDeliverableService.js";
import { gatherTaskResearchDraft } from "../services/sarah/document/sdpTaskResearchService.js";

process.env.STORAGE_BACKEND = "memory";
process.env.PERSONAL_SARAH_OPEN_WEB_ENABLED = "false";

const UID = "sdp05-task-uid";

async function run() {
    const draft = await gatherTaskResearchDraft({
        task: {
            id: "t-fixture",
            title: "Platinum mining outlook",
            notes: "Focus on Zimbabwe and regional supply.",
            meta: { criteria: "2024–2026" },
        },
        searchOverride: {
            results: [
                {
                    title: "Platinum group metals overview",
                    url: "https://example.org/pgms",
                    source: "wikipedia",
                    snippet: "PGM supply is concentrated in a few regions.",
                },
                {
                    title: "Mining policy brief",
                    url: "https://example.org/policy",
                    source: "brave",
                    snippet: "Export rules affect refining capacity.",
                },
            ],
        },
    });
    assert.ok(draft.markdown.includes("## Executive summary"));
    assert.ok(draft.sources.length >= 2);

    clearPersonalSarahDeliverablesForTests();
    const task = await createPersonalSarahTask(
        UID,
        {
            title: "Research platinum sector",
            taskKind: "execution",
            categoryId: "delegate",
            taskType: "research",
            meta: { item: "platinum mining Zimbabwe", criteria: "public sources" },
        },
        { skipAllowance: true }
    );

    const caps = resolveCapabilityIdsForTask(task);
    assert.deepEqual(caps, ["research.v1", "document.research.pdf.v1"]);

    const exec = await runTaskExecution(UID, task, { userApproved: true });
    const pdfDel = exec.deliverables.find((d) => d.format === "pdf" || d.kind === "research_pdf");
    assert.ok(pdfDel, "execution produces PDF deliverable");
    assert.ok(pdfDel.meta?.deliverableId, "links sdp deliverable id");

    const fresh = await getPersonalSarahTask(UID, task.id);
    assert.ok(fresh.meta?.sdpResearchDraft?.markdown, "persists research draft on task meta");
    assert.equal(fresh.lifecycleState, "awaiting_review");

    console.log("sdp-05-task-research-pdf.test.mjs OK");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});