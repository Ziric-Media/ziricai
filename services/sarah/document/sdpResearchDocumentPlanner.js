/**
 * SDP-04 — research report structure, source register, validation before PDF.
 */

/** @typedef {{ title?: string|null, url?: string|null, kind?: string|null, accessedAt?: string|null }} ResearchSource */

const STRICT_TYPES = new Set(["research_report"]);
const SOFT_TYPES = new Set(["feasibility_study", "formal_report"]);

const SECTION_CHECKS = [
    { key: "executiveSummary", label: "## Executive summary", re: /^##\s+(executive\s+summary|summary)\b/im },
    {
        key: "findings",
        label: "## Key findings (sourced facts)",
        re: /^##\s+(key\s+)?findings(\s|\(|$)|^##\s+sourced\s+facts\b/im,
    },
    {
        key: "assumptions",
        label: "## Assumptions and limitations",
        re: /^##\s+(assumptions(\s+and\s+limitations)?|limitations)\b/im,
    },
    { key: "recommendations", label: "## Recommendations", re: /^##\s+recommendations\b/im },
    {
        key: "references",
        label: "## References",
        re: /^##\s+(references|source\s+register|bibliography)\b/im,
    },
];

export const SDP_RESEARCH_DOCUMENT_RULES_BLOCK = `Sarah Document Studio — research PDFs (SDP-04):
- For **research_report** PDFs: run searchOpenWeb / readOpenWebPage / searchMyKnowledge first, then call **produceDocumentPdf** with **sources[]** (at least two items with title and/or url) and markdown that includes these **##** sections:
  - **Executive summary**
  - **Key findings (sourced facts)** — cite sources inline as [1], [2] matching the References list
  - **Assumptions and limitations** — separate guesswork from evidence
  - **Recommendations** — clearly labelled as Sarah's advice, not sourced fact
  - **References** — numbered list aligned with sources[]
- If validation fails (SDP_RESEARCH_VALIDATION), fix structure and sources; do not tell the user the PDF is ready.
- **feasibility_study** / **formal_report**: use the same discipline when the brief is research-heavy; sources strongly recommended.
- Never present assumptions or recommendations as sourced facts.`;

/**
 * @param {ResearchSource[]} sources
 * @returns {ResearchSource[]}
 */
export function normalizeResearchSources(sources) {
    const out = [];
    const seen = new Set();
    for (const raw of Array.isArray(sources) ? sources : []) {
        const title = raw?.title ? String(raw.title).trim().slice(0, 200) : null;
        const url = raw?.url ? String(raw.url).trim().slice(0, 500) : null;
        if (!title && !url) continue;
        const key = (url || title || "").toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
            title,
            url,
            kind: raw?.kind ? String(raw.kind).slice(0, 32) : null,
            accessedAt: raw?.accessedAt ? String(raw.accessedAt).slice(0, 32) : null,
        });
        if (out.length >= 40) break;
    }
    return out;
}

/**
 * @param {ResearchSource[]} sources
 */
export function formatSourcesAsMarkdownList(sources) {
    return sources
        .map((s, i) => {
            const n = i + 1;
            const label = s.title || s.url || "Source";
            const urlPart = s.url && s.title ? ` — ${s.url}` : s.url ? s.url : "";
            const kind = s.kind ? ` (${s.kind})` : "";
            return `${n}. ${label}${kind}${urlPart}`;
        })
        .join("\n");
}

/**
 * @param {{ docType?: string, markdown?: string, sources?: ResearchSource[], title?: string }} input
 */
export function planResearchDocument(input = {}) {
    const docType = String(input.docType || "report").trim().toLowerCase();
    const strict = STRICT_TYPES.has(docType);
    const soft = SOFT_TYPES.has(docType);
    if (!strict && !soft) {
        return {
            ok: true,
            markdown: String(input.markdown || "").trim(),
            sources: normalizeResearchSources(input.sources),
            warnings: [],
            meta: { docType, researchGrade: false },
        };
    }

    let markdown = String(input.markdown || "").trim();
    const sources = normalizeResearchSources(input.sources);
    /** @type {string[]} */
    const errors = [];
    /** @type {string[]} */
    const warnings = [];

    if (strict && sources.length < 2) {
        errors.push(
            "research_report requires at least 2 entries in sources[] (from searchOpenWeb, readOpenWebPage, or My Knowledge citations)."
        );
    }
    if (soft && sources.length < 1) {
        warnings.push("Add sources[] for a traceable research document.");
    }

    const missing = [];
    for (const check of SECTION_CHECKS) {
        if (check.key === "references") continue;
        if (!check.re.test(markdown)) missing.push(check.label);
    }
    const hasReferences = SECTION_CHECKS.find((c) => c.key === "references")?.re.test(markdown);

    if (strict && missing.length) {
        errors.push(`Missing required markdown sections: ${missing.join("; ")}`);
    } else if (soft && missing.length) {
        warnings.push(`Consider adding sections: ${missing.join("; ")}`);
    }

    if (!hasReferences) {
        if (sources.length) {
            markdown = `${markdown}\n\n## References\n\n${formatSourcesAsMarkdownList(sources)}`;
        } else if (strict) {
            errors.push("Include a ## References section or pass sources[] so References can be generated.");
        }
    }

    if (errors.length) {
        return { ok: false, errors, warnings, sources, meta: { docType, sourceCount: sources.length } };
    }

    return {
        ok: true,
        markdown,
        sources,
        warnings,
        meta: {
            docType,
            researchGrade: true,
            sourceCount: sources.length,
            strict,
        },
    };
}