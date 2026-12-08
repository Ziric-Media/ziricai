/**
 * SDP — in-chat Writing card (preview, edit, PDF/Word download).
 */

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function writingKindLabel(docType) {
  const t = String(docType || '').toLowerCase();
  if (t === 'proposal' || t === 'letter' || t === 'educational') return 'Writing';
  if (t === 'research_report' || t === 'formal_report' || t === 'report') return 'Report';
  if (t === 'policy') return 'Policy';
  if (t === 'business_plan' || t === 'project_plan' || t === 'feasibility_study') return 'Plan';
  if (t === 'company_profile') return 'Profile';
  return 'Document';
}

function stripDuplicateTitle(markdown, title) {
  const md = String(markdown || '').trim();
  const t = String(title || '').trim();
  if (!md || !t) return md;
  const lines = md.split(/\r?\n/);
  const first = lines[0]?.replace(/^#+\s*/, '').trim();
  if (first && first.toLowerCase() === t.toLowerCase()) {
    return lines.slice(1).join('\n').trim();
  }
  return md;
}

function renderWritingBodyHtml(markdown, title) {
  const bodyMd = stripDuplicateTitle(markdown, title);
  const fmt = window.SARAH_THREAD_FORMAT;
  if (fmt?.formatAssistantMarkdown && bodyMd) {
    return fmt.formatAssistantMarkdown(bodyMd);
  }
  return `<p>${esc(bodyMd).replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br>')}</p>`;
}

function metaLine(d) {
  const parts = [
    d.templateLabel,
    d.pagesLabel,
    d.fileSizeLabel,
    d.version > 1 ? `v${Number(d.version)}` : null,
  ].filter(Boolean);
  return parts.join(' · ');
}

/**
 * @param {object[]} deliverables
 */
export function renderDocumentWritingCardsMarkup(deliverables) {
  if (!Array.isArray(deliverables) || !deliverables.length) return '';
  const cards = deliverables
    .map((d) => {
      const title = String(d.title || 'Document');
      const titleUpper = esc(title.toUpperCase());
      const kind = esc(writingKindLabel(d.docType));
      const id = esc(d.deliverableId || '');
      const docType = esc(d.docType || 'report');
      const fileName = esc(d.fileName || 'document.pdf');
      const titleAttr = esc(title);
      const md = d.markdownPreview || d.markdown || d.summary || '';
      const bodyHtml = renderWritingBodyHtml(md, title);
      const meta = esc(metaLine(d) || '');
      const payload = encodeURIComponent(
        JSON.stringify({
          deliverableId: d.deliverableId,
          title,
          docType: d.docType,
          fileName: d.fileName,
          markdownPreview: md,
        })
      );
      return `<article class="sdp-writing-card" data-sdp-writing-card="${id}">
      <header class="sdp-writing-card__toolbar">
        <span class="sdp-writing-card__kind">${kind}</span>
        <section class="sdp-writing-card__tools" aria-label="Document tools">
          <button type="button" class="sdp-writing-card__icon-btn" data-sdp-copy="${id}" title="Copy text" aria-label="Copy text">⎘</button>
          <button type="button" class="sdp-writing-card__icon-btn" data-sdp-expand="${payload}" title="Expand" aria-label="Expand document">⤢</button>
        </section>
      </header>
      <div class="sdp-writing-card__scroll">
        <h3 class="sdp-writing-card__title">${titleUpper}</h3>
        <div class="sdp-writing-card__body thread-prose thread-prose--rich thread-prose--personal">${bodyHtml}</div>
      </div>
      <p class="sdp-writing-card__meta">${meta}</p>
      <div class="sdp-writing-card__actions">
        <button type="button" class="sdp-writing-card__btn sdp-writing-card__btn--ghost" data-sdp-edit="${id}" data-sdp-doctype="${docType}" data-sdp-title="${titleAttr}">Edit</button>
        <button type="button" class="sdp-writing-card__btn" data-sdp-download="${id}" data-sdp-filename="${fileName}">Download PDF</button>
        <button type="button" class="sdp-writing-card__btn sdp-writing-card__btn--ghost" data-sdp-word="${id}" data-sdp-title="${titleAttr}">Word</button>
      </div>
      <textarea class="sdp-writing-card__raw hidden" data-sdp-raw="${id}" readonly>${esc(md)}</textarea>
    </article>`;
    })
    .join('');
  return `<div class="thread-sdp-deliverables sdp-writing-cards" role="group" aria-label="Your document">${cards}</div>`;
}

function ensureWritingSheet() {
  let root = document.getElementById('sdp-writing-sheet');
  if (root) return root;
  root = document.createElement('div');
  root.id = 'sdp-writing-sheet';
  root.className = 'sdp-writing-sheet hidden';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `
    <div class="sdp-writing-sheet__backdrop" data-sdp-sheet-close></div>
    <div class="sdp-writing-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="sdp-writing-sheet-title">
      <header class="sdp-writing-sheet__head">
        <p class="sdp-writing-sheet__kind" id="sdp-writing-sheet-kind">Writing</p>
        <button type="button" class="sdp-writing-sheet__close" data-sdp-sheet-close aria-label="Close">×</button>
      </header>
      <h2 class="sdp-writing-sheet__title" id="sdp-writing-sheet-title"></h2>
      <div class="sdp-writing-sheet__body thread-prose thread-prose--rich thread-prose--personal" id="sdp-writing-sheet-body"></div>
      <div class="sdp-writing-sheet__actions" id="sdp-writing-sheet-actions"></div>
    </div>`;
  document.body.appendChild(root);
  return root;
}

function closeWritingSheet() {
  const root = document.getElementById('sdp-writing-sheet');
  root?.classList.add('hidden');
  root?.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('is-sdp-writing-open');
}

export function openWritingSheet(data, { onEdit, onDownloadPdf, onDownloadWord } = {}) {
  const root = ensureWritingSheet();
  const title = String(data?.title || 'Document');
  root.querySelector('#sdp-writing-sheet-kind').textContent = writingKindLabel(data?.docType);
  root.querySelector('#sdp-writing-sheet-title').textContent = title.toUpperCase();
  root.querySelector('#sdp-writing-sheet-body').innerHTML = renderWritingBodyHtml(
    data?.markdownPreview || '',
    title
  );
  const actions = root.querySelector('#sdp-writing-sheet-actions');
  const id = data?.deliverableId || '';
  actions.innerHTML = `
    <button type="button" class="sdp-writing-card__btn sdp-writing-card__btn--ghost" data-sdp-sheet-edit>Edit with Sarah</button>
    <button type="button" class="sdp-writing-card__btn" data-sdp-sheet-pdf>Download PDF</button>
    <button type="button" class="sdp-writing-card__btn sdp-writing-card__btn--ghost" data-sdp-sheet-word>Download Word</button>`;
  actions.querySelector('[data-sdp-sheet-edit]')?.addEventListener('click', () => {
    closeWritingSheet();
    onEdit?.(id, title, data?.docType);
  });
  actions.querySelector('[data-sdp-sheet-pdf]')?.addEventListener('click', () => {
    onDownloadPdf?.(id, data?.fileName);
  });
  actions.querySelector('[data-sdp-sheet-word]')?.addEventListener('click', () => {
    onDownloadWord?.(id, title);
  });
  root.querySelectorAll('[data-sdp-sheet-close]').forEach((b) => {
    b.onclick = closeWritingSheet;
  });
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  document.body.classList.add('is-sdp-writing-open');
}

/**
 * @param {HTMLElement} log
 * @param {{ onEdit, onDownloadPdf, onDownloadWord }} handlers
 */
export function bindDocumentWritingCards(log, handlers = {}) {
  if (!log) return;
  log.querySelectorAll('[data-sdp-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-sdp-copy') || '';
      const raw = log.querySelector(`textarea[data-sdp-raw="${CSS.escape(id)}"]`);
      const text = raw?.value || '';
      try {
        await navigator.clipboard.writeText(text);
        btn.setAttribute('title', 'Copied');
      } catch {
        /* ignore */
      }
    });
  });
  log.querySelectorAll('[data-sdp-expand]').forEach((btn) => {
    btn.addEventListener('click', () => {
      try {
        const data = JSON.parse(decodeURIComponent(btn.getAttribute('data-sdp-expand') || '%7B%7D'));
        openWritingSheet(data, handlers);
      } catch {
        /* ignore */
      }
    });
  });
  log.querySelectorAll('[data-sdp-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onEdit?.(
        btn.getAttribute('data-sdp-edit'),
        btn.getAttribute('data-sdp-title'),
        btn.getAttribute('data-sdp-doctype')
      );
    });
  });
  log.querySelectorAll('[data-sdp-download]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-sdp-download') || '';
      btn.disabled = true;
      void Promise.resolve(
        handlers.onDownloadPdf?.(id, btn.getAttribute('data-sdp-filename'))
      ).finally(() => {
        btn.disabled = false;
      });
    });
  });
  log.querySelectorAll('[data-sdp-word]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-sdp-word') || '';
      btn.disabled = true;
      void Promise.resolve(
        handlers.onDownloadWord?.(id, btn.getAttribute('data-sdp-title'))
      ).finally(() => {
        btn.disabled = false;
      });
    });
  });
}