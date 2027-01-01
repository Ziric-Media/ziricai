# SDP-03 — Chat delivery UX and My Documents hub

**Status:** implemented (2026-12-07)  
**Depends on:** [SDP-02_TEMPLATES_FORMATTING.md](./SDP-02_TEMPLATES_FORMATTING.md)

---

## 1. Scope delivered

| Feature | Detail |
|---------|--------|
| **Rich chat cards** | Template family, page count, file size, version, date on PDF bubbles |
| **My Documents panel** | Menu → **My Documents**; list, download, **Revise in chat** |
| **Profile shortcut** | Public profile → **My Documents** → Open |
| **Metadata** | `pageCount`, `templateLabel` stored on deliverable; exposed via API |
| **Revision path** | UI prefills chat with `parentDeliverableId`; Sarah calls `produceDocumentPdf` |

---

## 2. Navigation

| Entry | Hash / panel |
|-------|----------------|
| Drawer | `data-ms-drawer-panel="documents"` → `home/documents` |
| Profile | `profileOpenDocuments` → same panel |
| Chat card | **All documents** → documents panel |

---

## 3. API (unchanged routes, richer JSON)

`GET /api/personal-sarah/deliverables` and tool responses include:

- `templateLabel`, `pageCount`, `pagesLabel`, `fileSizeLabel`, `createdAtDisplay`
- `downloadPath` / `downloadUrl`

---

## 4. Client modules

| Area | Path |
|------|------|
| Hub UI | `users/index.html` (`data-ms-panel="documents"`), `users/js/app.js` (`renderMyDocumentsPanel`) |
| API bridge | `users/js/live-bridge.mjs` (`fetchPersonalDocumentDeliverables`) |
| Chat cards | `renderDocumentDeliverablesMarkup`, `sdpDeliverableMetaLine` |
| Styles | `users/css/app.css` (`.sdp-docs-*`, revise buttons) |

---

## 5. Sarah behaviour

- After a successful PDF, mention **My Documents** when listing history (`listDocumentDeliverables`).
- Revisions: always pass **`parentDeliverableId`** when the user is updating an existing PDF.

---

## 6. Verification

```bash
node test/sdp-01-pdf-deliverable.test.mjs
node test/sdp-02-templates.test.mjs
node test/sdp-03-documents-hub.test.mjs
```

**Spencer UAT**

1. Generate a PDF in chat — card shows e.g. *Proposal · 3 pages · 120 KB*.
2. Menu → **My Documents** — same file listed with Download / Revise.
3. **Revise in chat** — compose prefilled; ask for a change; new PDF should be **v2** with new `deliverableId`.

---

## 7. Next — SDP-04

Done — [SDP-04_RESEARCH_CITATIONS.md](./SDP-04_RESEARCH_CITATIONS.md).