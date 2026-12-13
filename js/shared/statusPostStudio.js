/**
 * Status Post Studio — split editor + Sarah Status-style live preview + schedule.
 * Used by Company Portal (tenant timelines) and Mission Control (seeded profiles).
 */

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function statusPostStudioStyles() {
  return `
.status-studio{margin:0}
.status-studio-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(280px,.85fr);gap:20px;align-items:start}
@media (max-width:960px){.status-studio-grid{grid-template-columns:1fr}}
.status-studio-editor{background:var(--bg-card,#fff);border:1px solid var(--border-color,#e5e7eb);border-radius:12px;padding:18px 20px}
.status-studio-editor-title{margin:0 0 4px;font-size:18px;font-weight:700;color:var(--text-primary,#111)}
.status-studio-editor-sub{margin:0 0 16px;font-size:13px;color:var(--text-secondary,#64748b)}
.status-studio-body-wrap{margin-bottom:14px}
.status-studio-body{width:100%;min-height:120px;resize:vertical;box-sizing:border-box;padding:12px 14px;border:1px solid var(--border-color,#e5e7eb);border-radius:10px;font-size:15px;line-height:1.5;font-family:inherit;background:var(--bg-card,#fff);color:var(--text-primary,#111)}
.status-studio-body:focus{outline:none;border-color:var(--primary,#2563eb);box-shadow:0 0 0 3px color-mix(in srgb,var(--primary,#2563eb) 14%,transparent)}
.status-studio-media-slot{margin-bottom:14px}
.status-studio-schedule-panel{margin-bottom:14px;padding:12px 14px;border-radius:10px;background:color-mix(in srgb,var(--primary,#2563eb) 5%,var(--bg-elevated,#f8fafc));border:1px solid color-mix(in srgb,var(--primary,#2563eb) 18%,var(--border-color,#e5e7eb))}
.status-studio-schedule-panel label{display:block;font-size:12px;font-weight:600;margin-bottom:6px;color:var(--text-secondary)}
.status-studio-schedule-panel input[type="datetime-local"]{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid var(--border-color,#e5e7eb)}
.status-studio-schedule-hint{margin:6px 0 0;font-size:12px;color:var(--text-secondary)}
.status-studio-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;align-items:center;padding-top:4px}
.status-studio-actions .btn-schedule{margin-right:auto}
.status-studio-preview-col{position:sticky;top:16px}
.status-studio-preview-label{margin:0 0 10px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--text-secondary)}
.status-studio-preview-card{border:1px solid var(--border-color,#e5e7eb);border-radius:12px;background:var(--bg-card,#fff);overflow:hidden;box-shadow:0 4px 24px rgba(15,23,42,.06)}
.status-studio-preview-head{display:flex;align-items:center;gap:10px;padding:14px 14px 10px}
.status-studio-preview-avatar{width:40px;height:40px;border-radius:50%;object-fit:cover;background:#cbd5e1;flex-shrink:0}
.status-studio-preview-avatar--ph{display:grid;place-items:center;font-weight:700;font-size:15px;color:#fff;background:linear-gradient(135deg,#6366f1,#2563eb)}
.status-studio-preview-meta{min-width:0}
.status-studio-preview-name{font-weight:700;font-size:14px;color:var(--text-primary);line-height:1.25}
.status-studio-preview-sub{font-size:12px;color:var(--text-secondary)}
.status-studio-preview-body{padding:0 14px 10px;font-size:14px;line-height:1.5;white-space:pre-wrap;word-break:break-word;color:var(--text-primary);min-height:1.2em}
.status-studio-preview-body.is-empty{color:var(--text-secondary);font-style:italic}
.status-studio-preview-media{margin:0 14px 14px;border-radius:10px;overflow:hidden;background:#0f172a;max-height:320px;display:flex;align-items:center;justify-content:center}
.status-studio-preview-media img,.status-studio-preview-media video{width:100%;max-height:320px;object-fit:cover;display:block}
.status-studio-preview-media[hidden]{display:none!important}
.status-studio-preview-foot{display:flex;gap:16px;padding:10px 14px 14px;border-top:1px solid var(--border-color,#e5e7eb);font-size:12px;color:var(--text-secondary)}
`;
}

/**
 * @param {{
 *   title?: string,
 *   subtitle?: string,
 *   bodyPlaceholder?: string,
 *   authorName?: string,
 *   authorMeta?: string,
 *   authorAvatarUrl?: string|null,
 *   mediaSlotHtml?: string,
 *   showSchedule?: boolean,
 *   idPrefix?: string,
 * }} opts
 */
export function statusPostStudioHtml(opts = {}) {
  const id = opts.idPrefix || 'statusStudio';
  const name = opts.authorName || 'Your page';
  const meta = opts.authorMeta || 'Preview · Sarah Status';
  const initial = name.trim().slice(0, 1).toUpperCase() || '?';
  const avatar = opts.authorAvatarUrl
    ? `<img class="status-studio-preview-avatar" data-studio-preview-avatar src="${esc(opts.authorAvatarUrl)}" alt="" />`
    : `<motionspan class="status-studio-preview-avatar status-studio-preview-avatar--ph" data-studio-preview-avatar aria-hidden="true">${esc(initial)}</motionspan>`;

  return `
<div class="status-studio" data-status-studio>
  <div class="status-studio-grid">
    <div class="status-studio-editor">
      <h3 class="status-studio-editor-title">${esc(opts.title || 'Create post')}</h3>
      ${opts.subtitle ? `<p class="status-studio-editor-sub">${opts.subtitle}</p>` : ''}
      <motionlabel class="status-studio-body-wrap">
        <span class="visually-hidden">Post caption</span>
        <textarea class="status-studio-body" data-studio-body id="${esc(id)}Body" rows="5" placeholder="${esc(opts.bodyPlaceholder || 'Write your post…')}"></textarea>
      </motionlabel>
      <motiondiv class="status-studio-media-slot" data-studio-media-slot>
        ${opts.mediaSlotHtml || ''}
      </motiondiv>
      ${
        opts.showSchedule !== false
          ? `<motionmotiondiv class="status-studio-schedule-panel" data-studio-schedule-panel hidden>
        <label for="${esc(id)}Schedule">When to publish</label>
        <input type="datetime-local" id="${esc(id)}Schedule" data-studio-schedule />
        <p class="status-studio-schedule-hint">Pick a future date and time, or hide scheduling to post immediately.</p>
      </motionmotiondiv>`
          : ''
      }
      <motionmotionmotiondiv class="status-studio-actions">
        ${
          opts.showSchedule !== false
            ? `<button type="button" class="btn btn-secondary btn-schedule" data-studio-schedule-toggle>Schedule</button>`
            : ''
        }
        <button type="button" class="btn btn-primary" data-studio-submit>Post</button>
      </motionmotionmotiondiv>
    </motionmotiondiv>
    <aside class="status-studio-preview-col">
      <h4 class="status-studio-preview-label">Preview</h4>
      <article class="status-studio-preview-card" aria-live="polite">
        <header class="status-studio-preview-head">
          ${avatar.replace('motionspan', 'span').replace('/motionspan', '/span')}
          <motionmotionmotionmotiondiv class="status-studio-preview-meta">
            <div class="status-studio-preview-name" data-studio-preview-name>${esc(name)}</div>
            <div class="status-studio-preview-sub" data-studio-preview-sub>${esc(meta)}</div>
          </motionmotionmotionmotiondiv>
        </header>
        <p class="status-studio-preview-body is-empty" data-studio-preview-body>Your caption will appear here…</p>
        <motionmotionmotionmotionmotionmotionmotiondiv class="status-studio-preview-media" data-studio-preview-media hidden></motionmotionmotionmotionmotionmotionmotiondiv>
        <footer class="status-studio-preview-foot">
          <span>Like</span><span>Comment</span><span>Share</span>
        </footer>
      </article>
    </aside>
  </motionmotiondiv>
</motionmotiondiv>`.replace(/motion/g, '');
}

/**
 * @param {HTMLElement} root
 * @param {{
 *   getAuthor?: () => { name?: string, meta?: string, avatarUrl?: string|null },
 *   getLocalMedia?: () => { file?: File|null, url?: string|null, kind?: 'image'|'video'|null },
 *   onSubmit?: (payload: { body: string, scheduledAt: string|null, publish: 'now'|'schedule' }) => void|Promise<void>,
 * }} options
 */
export function bindStatusPostStudio(root, options = {}) {
  if (!root) return () => {};
  const studio = root.querySelector('[data-status-studio]') || root;
  const bodyEl = studio.querySelector('[data-studio-body]');
  const previewBody = studio.querySelector('[data-studio-preview-body]');
  const previewMedia = studio.querySelector('[data-studio-preview-media]');
  const previewName = studio.querySelector('[data-studio-preview-name]');
  const previewSub = studio.querySelector('[data-studio-preview-sub]');
  const previewAvatar = studio.querySelector('[data-studio-preview-avatar]');
  const schedulePanel = studio.querySelector('[data-studio-schedule-panel]');
  const scheduleInput = studio.querySelector('[data-studio-schedule]');
  const scheduleToggle = studio.querySelector('[data-studio-schedule-toggle]');
  const submitBtn = studio.querySelector('[data-studio-submit]');

  let localMediaUrl = null;

  function revokeLocal() {
    if (localMediaUrl && localMediaUrl.startsWith('blob:')) URL.revokeObjectURL(localMediaUrl);
    localMediaUrl = null;
  }

  function refreshAuthor() {
    const a = options.getAuthor?.() || {};
    if (previewName && a.name) previewName.textContent = a.name;
    if (previewSub && a.meta) previewSub.textContent = a.meta;
    if (previewAvatar && a.avatarUrl) {
      if (previewAvatar.tagName === 'IMG') {
        previewAvatar.src = a.avatarUrl;
      }
    }
  }

  function refreshPreview() {
    refreshAuthor();
    const text = bodyEl?.value?.trim() || '';
    if (previewBody) {
      previewBody.textContent = text || 'Your caption will appear here…';
      previewBody.classList.toggle('is-empty', !text);
    }
    const media = options.getLocalMedia?.() || {};
    revokeLocal();
    let url = media.url || null;
    if (media.file) {
      localMediaUrl = URL.createObjectURL(media.file);
      url = localMediaUrl;
    }
    if (!previewMedia) return;
    previewMedia.innerHTML = '';
    if (!url) {
      previewMedia.hidden = true;
      return;
    }
    previewMedia.hidden = false;
    const kind = media.kind || (media.file?.type?.startsWith('video/') ? 'video' : 'image');
    if (kind === 'video') {
      const v = document.createElement('video');
      v.src = url;
      v.controls = true;
      v.muted = true;
      v.playsInline = true;
      previewMedia.appendChild(v);
    } else {
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      previewMedia.appendChild(img);
    }
  }

  const onBodyInput = () => refreshPreview();
  bodyEl?.addEventListener('input', onBodyInput);

  const mediaSlot = studio.querySelector('[data-studio-media-slot]');
  mediaSlot?.addEventListener('change', (e) => {
    if (e.target?.matches('input[type="file"]') || e.target?.matches('[data-img-url]')) {
      refreshPreview();
    }
  });
  mediaSlot?.addEventListener('input', (e) => {
    if (e.target?.matches('[data-img-url]')) refreshPreview();
  });

  const onScheduleToggle = () => {
    if (!schedulePanel) return;
    const show = schedulePanel.hidden;
    schedulePanel.hidden = !show;
    scheduleToggle?.setAttribute('aria-expanded', show ? 'true' : 'false');
    submitBtn.textContent = show ? 'Schedule post' : 'Post';
    if (!show && scheduleInput) scheduleInput.value = '';
  };
  scheduleToggle?.addEventListener('click', onScheduleToggle);

  const onSubmit = async () => {
    const body = bodyEl?.value?.trim() || '';
    const scheduleVisible = schedulePanel && !schedulePanel.hidden;
    let scheduledAt = null;
    let publish = 'now';
    if (scheduleVisible && scheduleInput?.value) {
      const t = new Date(scheduleInput.value);
      if (Number.isNaN(t.getTime())) {
        throw new Error('Invalid schedule time');
      }
      if (t.getTime() > Date.now() + 5000) {
        publish = 'schedule';
        scheduledAt = t.toISOString();
      }
    }
    await options.onSubmit?.({ body, scheduledAt, publish });
  };
  submitBtn?.addEventListener('click', () => {
    onSubmit().catch(() => {});
  });

  refreshPreview();

  const dispose = () => {
    bodyEl?.removeEventListener('input', onBodyInput);
    scheduleToggle?.removeEventListener('click', onScheduleToggle);
    revokeLocal();
  };

  return { refreshPreview, dispose, getBody: () => bodyEl?.value?.trim() || '', clearBody: () => { if (bodyEl) bodyEl.value = ''; } };
}

/** Read image URL from portal image upload control inside slot */
export function readPortalImageUrlFromStudio(root) {
  const slot = root.querySelector('[data-studio-media-slot]');
  const wrap = slot?.querySelector('[data-img-url]');
  const hidden = slot?.querySelector('[data-img-url-hidden]');
  return (wrap?.value || hidden?.value || '').trim();
}

/** Preview URL from portal upload preview img */
export function readPortalImagePreviewUrlFromStudio(root) {
  const preview = root.querySelector('[data-studio-media-slot] [data-img-preview]');
  const video = preview?.querySelector('video');
  if (video?.src) return video.src;
  const img = preview?.querySelector('img');
  return img?.src || readPortalImageUrlFromStudio(root) || null;
}

/** @returns {{ url: string, kind: 'image'|'video' }|null} */
export function readStatusPostMediaFromStudio(root) {
  const slot = root.querySelector('[data-studio-media-slot]');
  const url = readPortalImageUrlFromStudio(root);
  if (!url) return null;
  const kindHidden = slot?.querySelector('[data-media-kind-hidden]');
  const kind = kindHidden?.value === 'video' ? 'video' : 'image';
  return { url, kind };
}