# SDP-02 — Professional templates and document formatting

**Status:** implemented (2026-12-07)  
**Depends on:** [SDP-01_PDF_ENGINE.md](./SDP-01_PDF_ENGINE.md)

---

## 1. Scope delivered

| Feature | Detail |
|---------|--------|
| **Doc-type templates** | Cover page, accent colour, label, table header colour per `docType` |
| **Cover page** | Branded band, title, date, prepared-for, confidentiality line on proposals/plans/policies |
| **Body layout** | Running header (title + doc family), section heading underline, page footers |
| **Tables** | GFM pipe tables in markdown → striped grid with header row |
| **Letter mode** | `docType: letter` — no cover; compact title block |

**Still deferred:** user logo upload, HTML/CSS engine, multi-column layouts, auto table of contents.

---

## 2. Template registry

**Module:** `services/sarah/document/sdpDocumentTemplates.js`  
**Resolver:** `resolveSdpDocumentTemplate(docType)`

| docType | Cover | Confidentiality banner |
|---------|-------|-------------------------|
| `research_report`, `report`, `formal_report` | Yes | No |
| `proposal`, `business_plan` | Yes | Yes |
| `policy` | Yes | Yes |
| `company_profile`, `project_plan`, `feasibility_study`, `educational` | Yes | No |
| `letter` | No | No |
| `other` | Yes | No |

---

## 3. Markdown conventions (for Sarah)

Sarah should pass **full body** markdown to `produceDocumentPdf`:

- `#` / `##` / `###` for structure (cover already shows document title — body can start at `##`).
- **Pipe tables** for numeric or comparative data:

```markdown
| Milestone | Owner | Due |
| --- | --- | --- |
| Kick-off | PM | Week 1 |
```

- Use `docType` aligned to user intent (`proposal` vs `research_report` vs `policy`).

References: still via `sources[]` on the tool **and/or** a `## References` section in markdown.

---

## 4. Key modules

| Module | Role |
|--------|------|
| `sdpDocumentTemplates.js` | Template definitions |
| `sdpMarkdownBlocks.js` | Table + block parsing |
| `sdpPdfTable.js` | PDF table painting |
| `sdpPdfRenderer.js` | Cover, running headers, block render |

---

## 5. Verification

```bash
node test/sdp-01-pdf-deliverable.test.mjs
node test/sdp-02-templates.test.mjs
```

**Spencer UAT**

1. *"Prepare a sponsorship proposal PDF with a budget table for Q1 and Q2."* — cover + confidential banner + table.
2. *"Company profile PDF for [business] with a services table."* — blue profile styling.
3. *"Formal letter PDF to [recipient] …"* — letter layout without cover page.

---

## 6. Next — SDP-03

Done — [SDP-03_CHAT_AND_DOCUMENTS_HUB.md](./SDP-03_CHAT_AND_DOCUMENTS_HUB.md).