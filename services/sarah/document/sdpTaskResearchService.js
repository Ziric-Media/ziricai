/**
 * SDP-05 — Sarah Tasks long research → SDP-04 markdown → PDF deliverable.
 */
import { searchOpenWeb } from "../openWeb/openWebSearchService.js";
import {
    normalizeResearchSources,
    planResearchDocument,
} from "./sdpResearchDocumentPlanner.js";

/**
 * @param {object} task
 */
export function buildResearchQueryFromTask(task) {
    const bits = [
        task.meta?.item,
        task.meta?.criteria,
        task.notes,
        task.title,
    ]
        .map((v) => (v == null ? "" : String(v).trim()))
        .filter(Boolean);
    const q = bits[0] || task.title || "research";
    return q.slice(0, 240);
}

/**
 * @param {Array<{ title?: string, url?: string|null, source?: string, snippet?: string }>} rows
 */
export function mapOpenWebResultsToSources(rows) {
    const accessedAt = new Date().toISOString().slice(0, 10);
    return normalizeResearchSources(
        (rows || []).map((r) => ({
            title: r.title,
            url: r.url || null,
            kind: r.source || "web",
            accessedAt,
        }))
    );
}

/**
 * @param {object} task
 * @param {import("./sdpResearchDocumentPlanner.js").ResearchSource[]} sources
 * @param {Array<{ title?: string, snippet?: string }>} [hits]
 */
export function composeTaskResearchMarkdown(task, sources, hits = []) {
    const title = String(task.title || "Research").trim();
    const subject = task.meta?.item || task.meta?.criteria || title;
    const org = task.meta?.organisation || task.meta?.govDepartmentName || null;
    const now = new Date().toISOString().slice(0, 10);

    const findings = [];
    const limit = Math.min(sources.length, hits.length || sources.length, 6);
    for (let i = 0; i < limit; i += 1) {
        const sn = String(hits[i]?.snippet || hits[i]?.title || sources[i]?.title || "See source.").slice(0, 420);
        findings.push(`- ${sn} [${i + 1}]`);
    }
    if (!findings.length) {
        findings.push(`- Scope captured from your task brief; add chat detail to refine on the next pass. [1]`);
    }

    const assumptions = [
        "- Findings are from public web sources and your task notes on " + now + "; I did not verify with primary interviews.",
        "- Snippets may be incomplete; confirm critical facts on the linked pages.",
        org ? `- Organisation context (${org}) is descriptive only unless cited above.` : null,
    ].filter(Boolean);

    const recommendations = [
        "- Review the References list and open links for anything you will rely on in decisions.",
        "- Reply in the task chat with must-have constraints if you want a revised PDF.",
        "- Do not treat Sarah's recommendations as legal, medical, or financial advice.",
    ];

    const markdown = [
        `## Executive summary`,
        ``,
        `This report summarises publicly available material on **${subject}** for your task *${title}*.`,
        org ? `Context organisation: ${org}.` : "",
        ``,
        `## Key findings (sourced facts)`,
        ``,
        ...findings,
        ``,
        `## Assumptions and limitations`,
        ``,
        ...assumptions,
        ``,
        `## Recommendations`,
        ``,
        ...recommendations,
    ].join("\n");

    return markdown;
}

/**
 * @param {object} task
 * @param {import("./sdpResearchDocumentPlanner.js").ResearchSource[]} sources
 */
export function supplementSourcesForTask(task, sources) {
    const out = [...sources];
    const seen = new Set(out.map((s) => (s.url || s.title || "").toLowerCase()));
    const extras = [
        {
            title: `Task brief: ${String(task.title || "Research").slice(0, 120)}`,
            kind: "task",
        },
        task.notes
            ? { title: `Task notes (${String(task.notes).slice(0, 100)})`, kind: "task" }
            : { title: `Sarah Tasks research context (${task.id || "task"})`, kind: "task" },
    ];
    for (const e of extras) {
        const key = (e.title || "").toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(e);
        if (out.length >= 6) break;
    }
    return normalizeResearchSources(out);
}

/**
 * @param {{ task: object, uid?: string, searchOverride?: { results?: object[] } }} ctx
 */
export async function gatherTaskResearchDraft(ctx = {}) {
    const task = ctx.task || {};
    const query = buildResearchQueryFromTask(task);
    let hits = [];

    if (ctx.searchOverride?.results) {
        hits = ctx.searchOverride.results;
    } else {
        const search = await searchOpenWeb(query, { maxResults: 8, includeGoogleNews: true });
        hits = search?.ok && Array.isArray(search.results) ? search.results : [];
    }

    let sources = mapOpenWebResultsToSources(hits);
    sources = supplementSourcesForTask(task, sources);

    let markdown = composeTaskResearchMarkdown(task, sources, hits);
    const planned = planResearchDocument({
        docType: "research_report",
        markdown,
        sources,
        title: task.title,
    });

    if (!planned.ok) {
        throw Object.assign(
            new Error(planned.errors?.join(" ") || "Research draft validation failed"),
            { status: 400, code: "SDP_TASK_RESEARCH_VALIDATION", details: planned }
        );
    }

    return {
        query,
        title: String(task.title || "Research report").slice(0, 200),
        summary: `Research PDF for: ${query}`.slice(0, 500),
        markdown: planned.markdown,
        sources: planned.sources,
        warnings: planned.warnings || [],
        gatheredAt: new Date().toISOString(),
        hitCount: hits.length,
    };
}