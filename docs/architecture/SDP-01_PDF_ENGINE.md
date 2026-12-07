# SDP-01 — Document generation architecture and PDF engine

**Status:** implemented (v1 vertical slice, 2026-12-07)  
**Depends on:** [SDP-00_ARCHITECTURE_AUDIT.md](./SDP-00_ARCHITECTURE_AUDIT.md)  
**Programme boundary:** PSI acceptance unchanged; `draftStructuredDocument` remains markdown-only.

---

## 1. Decision summary

| Topic | Choice |
|-------|--------|
| **Renderer** | **PDFKit** (Node-native, Railway-friendly; no headless Chrome in v1) |
| **Input** | Markdown → layout blocks → PDF (headings, paragraphs, lists, references) |
| **Storage** | Firebase Storage `personalSarahDeliverables/{uid}/{id}.pdf` when Admin credentials exist; else in-process memory map (dev / memory backend) |
| **Metadata** | Firestore `personalSarah/{uid}/deliverables/{deliverableId}` |
| **Download ACL** | `requireConsumerScope()` + `uid` match on every list/get/content route |
| **Validation** | `%PDF-` magic bytes on write and read; sha256 stored and verified on download |

**SDP-02:** Doc-type covers, running headers, GFM pipe tables — see [SDP-02_TEMPLATES_FORMATTING.md](./SDP-02_TEMPLATES_FORMATTING.md).  
**Still deferred:** user logo upload, HTML/CSS engine, headless-Chromium option.

---

## 2. Pipeline

```
produceDocumentPdf (tool)
  → createPersonalSarahPdfDeliverable
      → renderMarkdownDocumentPdf (sdpPdfRenderer.js)
      → persist bytes + Firestore row
  → chat: documentDeliverables[] + session message.deliverables
  → client: Download PDF (authenticated GET …/content)
```

---

## 3. Key modules

| Module | Path |
|--------|------|
| Markdown blocks | `services/sarah/document/sdpMarkdownBlocks.js` |
| PDF renderer | `services/sarah/document/sdpPdfRenderer.js` |
| Deliverables service | `services/users/personalSarahDeliverableService.js` |
| Sarah tools | `services/sarah/document/personalSarahSdpTools.js` |
| API routes | `services/api/personalSarahRoutes.js` |
| Chat UX | `users/js/app.js`, `users/js/live-bridge.mjs` |

---

## 4. API (consumer auth)

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/personal-sarah/deliverables` | Recent PDF index |
| `GET` | `/api/personal-sarah/deliverables/:id` | Metadata |
| `GET` | `/api/personal-sarah/deliverables/:id/content` | PDF bytes (`application/pdf`) |

---

## 5. Personal Sarah tools

- **`produceDocumentPdf`** — required `docType`, `title`, `markdown`; optional `summary`, `sources[]`, `parentDeliverableId` (revision version bump).
- **`listDocumentDeliverables`** — recent history for the user.

Prompt wiring: `personalSarahContext.js`, `personalSarahCapabilityIdentity.js`.

---

## 6. Verification

```bash
node test/sdp-01-pdf-deliverable.test.mjs
```

**Spencer UAT (after deploy):**

1. Personal Sarah: *"Create a one-page company profile PDF for [your business] using what you know."*
2. Confirm purple **PDF card** and **Download PDF** opens a valid file.
3. Ask for a revision with *"Update the profile and regenerate the PDF"* — version should increment.

---

## 7. Next phases

| Phase | Focus |
|-------|--------|
| **SDP-02** | Done — templates + tables ([SDP-02](./SDP-02_TEMPLATES_FORMATTING.md)) |
| **SDP-03** | Polish chat card, deliverables hub in Profile/Work |
| **SDP-04** | Research citations contract + mandatory sources for research_report |
| **SDP-05** | STE long-running research → PDF final step |
| **SDP-06** | My Knowledge / company profile auto-inject |
| **SDP-07** | Acceptance suite, malware scan hook, orphaned blob sweep |