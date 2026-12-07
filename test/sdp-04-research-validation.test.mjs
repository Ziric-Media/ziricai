/**
 * SDP-04 — research report validation and planner.
 */
import assert from "node:assert/strict";
import {
    planResearchDocument,
    normalizeResearchSources,
} from "../services/sarah/document/sdpResearchDocumentPlanner.js";
import {
    createPersonalSarahPdfDeliverable,
    clearPersonalSarahDeliverablesForTests,
} from "../services/users/personalSarahDeliverableService.js";

process.env.STORAGE_BACKEND = "memory";

const validMd = `## Executive summary

Overview.

## Key findings (sourced facts)

- Mining output rose in 2024 [1]
- Exports depend on power availability [2]

## Assumptions and limitations

- Public sources only; no site visits.

## Recommendations

- Monitor policy announcements quarterly.`;

const twoSources = [
    { title: "Chamber of Mines briefing", url: "https://example.org/mines", kind: "web" },
    { title: "National statistics abstract", url: "https://example.org/stats", kind: "web" },
];

async function run() {
    const bad = planResearchDocument({
        docType: "research_report",
        markdown: "## Executive summary\n\nOnly one section.",
        sources: [{ title: "Lonely", url: "https://example.com/one" }],
    });
    assert.equal(bad.ok, false);
    assert.ok(bad.errors?.length >= 2);

    const good = planResearchDocument({
        docType: "research_report",
        markdown: validMd,
        sources: twoSources,
    });
    assert.equal(good.ok, true);
    assert.ok(/## References/m.test(good.markdown));
    assert.equal(good.sources.length, 2);

    clearPersonalSarahDeliverablesForTests();
    const created = await createPersonalSarahPdfDeliverable("uid-r", {
        title: "Zimbabwe Mining Brief",
        docType: "research_report",
        markdown: validMd,
        sources: twoSources,
        summary: "SDP-04 validation path.",
    });
    assert.equal(created.researchMeta?.sourceCount, 2);
    assert.equal(created.sourcesLabel, "2 sources");

    const deduped = normalizeResearchSources([
        ...twoSources,
        { title: "Chamber of Mines briefing", url: "https://example.org/mines" },
    ]);
    assert.equal(deduped.length, 2);

    console.log("sdp-04-research-validation: ok");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});