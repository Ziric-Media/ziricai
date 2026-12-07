/**
 * ST-UX-01 / ST-UX-04 — task conversation workspace.
 */

function lifecycleLabel(state) {
    const map = {
        awaiting_approval: 'Awaiting your approval',
        in_progress: 'In progress',
        awaiting_user: 'Ready to help',
        acknowledging: 'Sarah is acknowledging',
        assigned: 'Assigned',
        completed: 'Completed',
        cancelled: 'Cancelled',
        awaiting_review: 'Review Sarah’s draft',
        submitted_pending_external: 'Approved — you submit',
    };
    return map[state] || 'Open';
}

function formatTimelineWhen(at) {
    if (!at) return 'When you set a date';
    const ms = Date.parse(at);
    if (!Number.isFinite(ms)) return String(at);
    return new Date(ms).toLocaleString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });
}

function timelineHtml(task, esc) {
    const rows = Array.isArray(task?.timeline) ? task.timeline : [];
    if (!rows.length) return '<p class="st-detail-empty">Sarah will build a timeline when this task has a due date.</p>';
    return `<ol class="st-ws-timeline">${rows
        .map(
            (row) =>
                `<li class="st-ws-timeline-item st-ws-timeline-item--${esc(row.kind || 'milestone')}"><time>${esc(formatTimelineWhen(row.at))}</time><span>${esc(row.label || '')}</span></li>`
        )
        .join('')}</ol>`;
}

function artifactsHtml(task, esc) {
    const rows = Array.isArray(task?.artifacts) ? task.artifacts : [];
    const dels = Array.isArray(task?.deliverables) ? task.deliverables : [];
    const parts = [];
    if (dels.length) {
        const files = dels
            .filter((d) => d.fileName || d.title)
            .map((d) => {
                const delId = d.meta?.deliverableId || (d.format === 'pdf' ? d.id : null);
                const dlBtn =
                    delId && (d.format === 'pdf' || d.meta?.downloadPath)
                        ? ` <button type="button" class="ms-link-btn" data-st-del-pdf="${esc(delId)}" data-st-del-filename="${esc(d.fileName || 'research.pdf')}">Download PDF</button>`
                        : '';
                return `<li><strong>${esc(d.title || d.kind || 'Deliverable')}</strong>${d.fileName ? ` · <code>${esc(d.fileName)}</code>` : ''} <span class="st-ws-pill">${esc(d.status || 'draft')}</span>${dlBtn}</li>`;
            })
            .join('');
        if (files) {
            parts.push(`<h3 class="st-detail-h">Deliverables</h3><ul class="st-ws-suggestions">${files}</ul>`);
        }
        const latestDel = dels[dels.length - 1];
        const previewDel = [...dels].reverse().find((d) => d.body && d.format !== 'pdf');
        if (previewDel?.body && !rows.length) {
            parts.push(
                `<article class="st-ws-artifact"><pre class="st-ws-artifact-body">${esc(previewDel.body || '')}</pre></article>`
            );
        }
    }
    if (rows.length) {
        const latest = rows[rows.length - 1];
        const status = latest.status === 'approved' ? 'Approved' : 'Draft';
        parts.push(`<h3 class="st-detail-h">Execution artifact <span class="st-ws-pill">${esc(status)}</span></h3>
      <article class="st-ws-artifact"><pre class="st-ws-artifact-body">${esc(latest.body || '')}</pre></article>`);
    }
    return parts.join('');
}

function suggestionsHtml(task, esc) {
  const rows = Array.isArray(task?.suggestions) ? task.suggestions : [];
  if (!rows.length) return '';
  return `<h3 class="st-detail-h">Sarah suggests</h3><ul class="st-ws-suggestions">${rows
    .map((s) => `<li>${esc(s)}</li>`)
    .join('')}</ul>`;
}

function knowledgeHtml(task, esc, knowledge) {
  const citations = knowledge?.citations?.length
    ? knowledge.citations
    : Array.isArray(task?.meta?.knowledgeCitations)
      ? task.meta.knowledgeCitations
      : [];
  const block = knowledge?.sourcesBlock || task?.meta?.knowledgeSourcesBlock || '';
  const docIds = knowledge?.sourceDocIds?.length ? knowledge.sourceDocIds : task?.sourceDocIds || [];
  if (!citations.length && !block && !docIds.length) return '';
  const hits = citations.length
    ? `<ul class="st-ws-knowledge-hits">${citations
        .map((c) => {
          const label = esc(c.fileName || c.label || c.sectionKey || 'Source');
          const snip = esc(String(c.snippet || '').slice(0, 240));
          return `<li><strong>${label}</strong>${snip ? `<p>${snip}</p>` : ''}</li>`;
        })
        .join('')}</ul>`
    : '';
  const docs =
    docIds.length > 0
      ? `<p class="st-ws-knowledge-docs">Linked documents: ${docIds.map((id) => esc(id)).join(', ')}</p>`
      : '';
  const sources = block ? `<pre class="st-ws-knowledge-sources">${esc(block)}</pre>` : '';
  return `<h3 class="st-detail-h">My Knowledge</h3><div class="st-ws-knowledge">${hits}${docs}${sources}</div>`;
}

function networkMatchHtml(networkMatch, esc) {
    const matches = networkMatch?.matches || [];
    if (!matches.length) {
        return '<p class="st-detail-empty">No Sarah Network listing matched this organisation yet. Sarah can still help using your notes.</p>';
    }
    const items = matches
        .map(
            (m) =>
                `<li class="st-network-match"><button type="button" class="ms-link-btn" data-st-open-discover="${esc(m.companyId)}">${esc(m.displayName)}${m.verified ? ' · verified' : ''}</button></li>`
        )
        .join('');
    return `<ul class="st-network-list">${items}</ul>`;
}

export function renderTaskWorkspace(task, session, esc, { networkMatch, knowledge } = {}) {
    const messages = session?.messages || [];
    const phase = task?.sarahPhase || 'idle';
    const isDone = task?.lifecycleState === 'completed' || task?.status === 'completed';
    const isCancelled = task?.lifecycleState === 'cancelled' || task?.status === 'cancelled';
    const phaseRow =
        phase === 'typing'
            ? `<article class="st-ws-bubble st-ws-bubble--sarah st-ws-bubble--phase" aria-busy="true"><div class="st-ws-typing"><span></span><span></span><span></span></div><p class="st-ws-phase-label">Sarah is typing…</p></article>`
          : phase === 'working'
            ? `<article class="st-ws-bubble st-ws-bubble--sarah st-ws-bubble--phase st-ws-bubble--working" aria-busy="true"><div class="st-ws-typing st-ws-typing--work"><span></span><span></span><span></span></div><p class="st-ws-phase-label">Sarah is working…</p></article>`
            : '';

    const transcript = messages
        .map((m) => {
            const mine = m.role === 'user';
            return `<article class="st-ws-bubble ${mine ? 'st-ws-bubble--user' : 'st-ws-bubble--sarah'}">
        <p class="st-ws-who">${mine ? 'You' : 'Sarah'}</p>
        <p class="st-ws-text">${esc(m.content || '')}</p>
      </article>`;
        })
        .join('');

    const checklist =
        Array.isArray(task?.checklist) && task.checklist.length
            ? `<ul class="st-ws-check st-ws-check--live">${task.checklist
                  .map(
                      (c, i) =>
                          `<li><button type="button" class="st-ws-check-btn${c.done ? ' is-done' : ''}" data-st-check-idx="${i}">${esc(c.label)}</button></li>`
                  )
                  .join('')}</ul>`
            : '<p class="st-detail-empty">No checklist yet.</p>';

    const due = task?.dueAt ? esc(new Date(task.dueAt).toLocaleString()) : 'No due date';
    const org = task?.meta?.organisation || task?.meta?.govDepartmentName || '';

    const actionRow = isDone
        ? '<p class="st-ws-done-note">This task is marked complete.</p>'
        : isCancelled
          ? '<p class="st-ws-done-note">This task was cancelled.</p>'
          : `<div class="st-ws-compose-actions">
          <button type="submit" class="st-cat-select st-ws-send">Send</button>
          <button type="button" class="ms-link-btn" data-st-ws-complete>Mark complete</button>
          <button type="button" class="ms-link-btn" data-st-ws-save-template>Save as template</button>
          <button type="button" class="ms-link-btn st-detail-cancel" data-st-ws-cancel>Cancel task</button>
        </div>`;

    return `
    <header class="st-ws-head">
      <button type="button" class="st-back" data-st-back>← Tasks</button>
      <h2 class="st-ws-title">${esc(task?.title || 'Task')}</h2>
      <p class="st-ws-meta"><span class="st-ws-pill">${esc(lifecycleLabel(task?.lifecycleState))}</span> · ${due}</p>
    </header>
    <nav class="st-ws-tabs" role="tablist">
      <button type="button" class="st-ws-tab is-active" data-st-ws-tab="chat" role="tab">Conversation</button>
      <button type="button" class="st-ws-tab" data-st-ws-tab="details" role="tab">Details</button>
      <button type="button" class="st-ws-tab" data-st-ws-tab="progress" role="tab">Progress</button>
    </nav>
    <section class="st-ws-panel" data-st-ws-panel="chat">
      <div class="st-ws-thread" id="stWsThread">${transcript}${phaseRow}</div>
      ${
        task?.lifecycleState === 'awaiting_approval' && !isDone && !isCancelled
          ? `<div class="st-ws-quick">
        <button type="button" class="st-tab" data-st-ws-quick="Yes, go ahead and start.">Go ahead</button>
        <button type="button" class="st-tab" data-st-ws-quick="Not yet — I need to add more details.">Not yet</button>
      </div>`
          : task?.lifecycleState === 'awaiting_review'
            ? `<div class="st-ws-quick">
        <button type="button" class="st-tab" data-st-ws-quick="Approve submit — this draft is final for me to use.">Approve submit</button>
      </div>`
            : ''
      }
      <form class="st-ws-composer" id="stWsComposer">
        <label class="st-ws-compose-label"><span class="visually-hidden">Message Sarah</span>
          <textarea name="message" rows="2" placeholder="Message Sarah about this task…" required ${isDone || isCancelled ? 'disabled' : ''}></textarea>
        </label>
        ${actionRow}
      </form>
    </section>
  <section class="st-ws-panel is-hidden" data-st-ws-panel="details" hidden>
      ${task?.notes ? `<p class="st-detail-notes">${esc(String(task.notes))}</p>` : ''}
      <dl class="st-ws-dl">
        <dt>Category</dt><dd>${esc(task?.categoryId || '—')}</dd>
        <dt>Type</dt><dd>${esc(task?.taskType || '—')}</dd>
        <dt>Kind</dt><dd>${esc(task?.taskKind || '—')}</dd>
        ${org ? `<dt>Organisation</dt><dd>${esc(org)}</dd>` : ''}
      </dl>
      <h3 class="st-detail-h">Sarah Network</h3>
      ${networkMatchHtml(networkMatch, esc)}
      ${knowledgeHtml(task, esc, knowledge)}
    </section>
    <section class="st-ws-panel is-hidden" data-st-ws-panel="progress" hidden>
      <div class="st-ws-intel-head">
        <h3 class="st-detail-h">Timeline</h3>
        <button type="button" class="ms-link-btn" data-st-ws-regen-intel>Refresh plan</button>
      </div>
      ${timelineHtml(task, esc)}
      <h3 class="st-detail-h">Checklist</h3>
      ${checklist}
      ${artifactsHtml(task, esc)}
      ${suggestionsHtml(task, esc)}
      ${knowledgeHtml(task, esc, knowledge)}
      ${task?.planSummary ? `<h3 class="st-detail-h">Sarah's plan</h3><p class="st-ws-plan">${esc(task.planSummary)}</p>` : ''}
    </section>`;
}

export function bindTaskWorkspace(root, { esc, hooks, onBack, onRefresh, networkMatch }) {
  root.querySelectorAll('[data-st-ws-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-st-ws-tab');
      root.querySelectorAll('[data-st-ws-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
      root.querySelectorAll('[data-st-ws-panel]').forEach((p) => {
        const on = p.getAttribute('data-st-ws-panel') === id;
        p.classList.toggle('is-hidden', !on);
        p.hidden = !on;
      });
    });
  });
  root.querySelector('[data-st-back]')?.addEventListener('click', () => onBack?.());
  root.querySelectorAll('[data-st-open-discover]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-st-open-discover');
      if (id && typeof globalThis.openDiscoverCompany === 'function') globalThis.openDiscoverCompany(id);
      else hooks.toast?.('Open Discover to view this organisation.');
    });
  });
  root.querySelectorAll('[data-st-check-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void (async () => {
        const idx = Number(btn.getAttribute('data-st-check-idx'));
        if (!Number.isFinite(idx) || !hooks.updateTask || !hooks.workspaceTaskId || !hooks.workspaceTask) return;
        const list = [...(hooks.workspaceTask.checklist || [])];
        if (!list[idx]) return;
        list[idx] = { ...list[idx], done: !list[idx].done };
        const done = list.filter((c) => c.done).length;
        const progress = list.length ? Math.round((done / list.length) * 100) : 0;
        await hooks.updateTask(hooks.workspaceTaskId, { checklist: list, progress });
        await onRefresh?.();
      })();
    });
  });
  const form = root.querySelector('#stWsComposer');
  root.querySelectorAll('[data-st-ws-quick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const text = btn.getAttribute('data-st-ws-quick') || '';
      const area = form?.querySelector('textarea[name=message]');
      if (area) area.value = text;
      form?.requestSubmit();
    });
  });
  root.querySelector('[data-st-ws-save-template]')?.addEventListener('click', () => {
    void (async () => {
      if (!hooks.saveTaskTemplate || !hooks.workspaceTaskId) {
        hooks.toast?.('Sign in to save templates.');
        return;
      }
      const res = await hooks.saveTaskTemplate(hooks.workspaceTaskId);
      if (res?.error) {
        hooks.toast?.(res.error);
        return;
      }
      hooks.toast?.('Saved to Templates tab.');
    })();
  });
  root.querySelector('[data-st-ws-complete]')?.addEventListener('click', () => {
    void (async () => {
      if (!hooks.updateTask || !hooks.workspaceTaskId) {
        hooks.toast?.('Sign in to update this task.');
        return;
      }
      await hooks.updateTask(hooks.workspaceTaskId, {
        status: 'completed',
        lifecycleState: 'completed',
        progress: 100,
      });
      hooks.toast?.('Task marked complete.');
      await onRefresh?.();
    })();
  });
  root.querySelector('[data-st-ws-regen-intel]')?.addEventListener('click', () => {
    void (async () => {
      if (!hooks.regenerateTaskIntelligence || !hooks.workspaceTaskId) {
        hooks.toast?.('Sign in to refresh Sarah’s plan.');
        return;
      }
      const res = await hooks.regenerateTaskIntelligence(hooks.workspaceTaskId);
      if (res?.error) {
        hooks.toast?.(res.error);
        return;
      }
      hooks.toast?.('Timeline and suggestions updated.');
      await onRefresh?.();
    })();
  });
  root.querySelectorAll('[data-st-del-pdf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void (async () => {
        const id = btn.getAttribute('data-st-del-pdf');
        const fileName = btn.getAttribute('data-st-del-filename') || undefined;
        if (!id) return;
        if (hooks.downloadTaskDeliverablePdf) {
          await hooks.downloadTaskDeliverablePdf(id, fileName);
          return;
        }
        hooks.toast?.('Sign in to download this PDF.');
      })();
    });
  });
  root.querySelector('[data-st-ws-cancel]')?.addEventListener('click', () => {
    void (async () => {
      if (!hooks.updateTask || !hooks.workspaceTaskId) return;
      if (!globalThis.confirm?.('Cancel this task?')) return;
      await hooks.updateTask(hooks.workspaceTaskId, { status: 'cancelled', lifecycleState: 'cancelled' });
      hooks.toast?.('Task cancelled.');
      onBack?.();
    })();
  });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    void (async () => {
      const fd = new FormData(form);
      const message = String(fd.get('message') || '').trim();
      if (!message) return;
      if (!hooks.sendTaskMessage) {
        hooks.toast?.('Sign in on a paid plan to chat on tasks.');
        return;
      }
      form.querySelector('button[type=submit]')?.setAttribute('disabled', 'true');
      const res = await hooks.sendTaskMessage(message);
      form.querySelector('button[type=submit]')?.removeAttribute('disabled');
      if (res?.error) {
        hooks.toast?.(res.error);
        return;
      }
      form.reset();
      await onRefresh?.();
      const thread = root.querySelector('#stWsThread');
      if (thread) thread.scrollTop = thread.scrollHeight;
    })();
  });
}