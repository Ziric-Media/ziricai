import { escapeHtml, pageHeader, loadingState, emptyState, showToast } from '../ui.js';
import {
  fetchStatusSeedAccounts,
  fetchStatusSeedProgrammeOverview,
  fetchStatusSeedStudio,
  pauseStatusSeedAccount,
  activateStatusSeedAccount,
  publishStatusSeedPost,
  fetchStatusSeedPosts,
  uploadSeedAvatar,
  uploadSeedCover,
  uploadSeedPostMedia,
} from '../services/statusSeedClient.js';
import {
  statusPostStudioHtml,
  statusPostStudioStyles,
  bindStatusPostStudio,
} from '../../shared/statusPostStudio.js';

const PROGRAMME_ID = 'status_starter_v1';

let selectedUid = null;
/** @type {File|null} */
let pendingPostMedia = null;
/** @type {File|null} */
let pendingAvatarFile = null;
/** @type {File|null} */
let pendingCoverFile = null;
/** @type {string|null} */
let pendingAvatarPreviewUrl = null;
/** @type {string|null} */
let pendingCoverPreviewUrl = null;

function revokeBlobUrl(url) {
  if (url && String(url).startsWith('blob:')) URL.revokeObjectURL(url);
}

function clearPendingVisuals() {
  revokeBlobUrl(pendingAvatarPreviewUrl);
  revokeBlobUrl(pendingCoverPreviewUrl);
  pendingAvatarPreviewUrl = null;
  pendingCoverPreviewUrl = null;
  pendingAvatarFile = null;
  pendingCoverFile = null;
}

function assignPendingAvatar(file) {
  revokeBlobUrl(pendingAvatarPreviewUrl);
  pendingAvatarFile = file || null;
  pendingAvatarPreviewUrl = file ? URL.createObjectURL(file) : null;
}

function assignPendingCover(file) {
  revokeBlobUrl(pendingCoverPreviewUrl);
  pendingCoverFile = file || null;
  pendingCoverPreviewUrl = file ? URL.createObjectURL(file) : null;
}

function attrUrl(url) {
  return String(url || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function fileChip(file, icon = '🖼') {
  if (!file) return '';
  return `<div class="mc-seed-media-chip" role="status">
    <span class="mc-seed-media-chip-icon" aria-hidden="true">${icon}</span>
    <span class="mc-seed-media-chip-text"><strong>${escapeHtml(file.name)}</strong><span class="muted"> · ${Math.round(file.size / 1024)} KB</span></span>
  </div>`;
}

function stateBadge(state) {
  if (state === 'paused') return '<span class="ops-tag">Paused</span>';
  if (state === 'archived') return '<span class="ops-tag">Archived</span>';
  return '<span class="ops-tag ops-tag--ok">Active</span>';
}

function avatarImg(url, label) {
  if (!url) {
    return `<div class="mc-seed-media-placeholder" aria-hidden="true">${escapeHtml(label.slice(0, 1))}</div>`;
  }
  return `<img class="mc-seed-avatar-img" src="${attrUrl(url)}" alt="" loading="lazy" />`;
}

function coverStyle(url) {
  if (!url) return '';
  const safe = String(url).replace(/\\/g, '\\\\').replace(/'/g, '%27');
  return ` style="background-image:url('${safe}')"`;
}

function postStatusPill(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'published') return '<span class="mc-seed-post-pill mc-seed-post-pill--published">Published</span>';
  if (s === 'scheduled') return '<span class="mc-seed-post-pill mc-seed-post-pill--scheduled">Scheduled</span>';
  if (s === 'draft') return '<span class="mc-seed-post-pill mc-seed-post-pill--draft">Draft</span>';
  return `<span class="mc-seed-post-pill">${escapeHtml(status || '—')}</span>`;
}

async function renderPostList(host, uid) {
  if (!host || !uid) return;
  const { data, error } = await fetchStatusSeedPosts(uid);
  const posts = data?.data?.posts || [];
  host.innerHTML = posts.length
    ? `<ul class="mc-seed-post-list">${posts
        .map((p) => {
          const body = (p.body || '').trim();
          const snippet = body ? escapeHtml(body.slice(0, 140)) + (body.length > 140 ? '…' : '') : '<span class="muted">(media only)</span>';
          return `<li class="mc-seed-post-item">
            <div class="mc-seed-post-item-head">${postStatusPill(p.status)}</div>
            <p class="mc-seed-post-item-body">${snippet}</p>
          </li>`;
        })
        .join('')}</ul>`
    : `<p class="mc-seed-post-empty muted">${emptyState(error || 'No posts yet.')}</p>`;
}

export async function renderMcStatusSeedAccounts(container) {
  container.innerHTML = loadingState('Loading seeded profiles…');
  const [listRes, overviewRes] = await Promise.all([
    fetchStatusSeedAccounts({ programmeId: PROGRAMME_ID }),
    fetchStatusSeedProgrammeOverview(PROGRAMME_ID),
  ]);
  const accounts = listRes.data?.data?.accounts || [];
  const overview = overviewRes.data?.data || {};
  if (!selectedUid && accounts[0]?.uid) selectedUid = accounts[0].uid;
  const studioRes = selectedUid ? await fetchStatusSeedStudio(selectedUid) : { data: null };
  const selected = accounts.find((a) => a.uid === selectedUid);
  const studio = studioRes?.data?.data;
  const savedPhotoURL = studio?.visuals?.photoURL;
  const savedCoverURL = studio?.visuals?.coverURL;
  const heroPhotoURL = pendingAvatarPreviewUrl || savedPhotoURL;
  const heroCoverURL = pendingCoverPreviewUrl || savedCoverURL;
  const showVisualPreviewBadge = Boolean(pendingAvatarPreviewUrl || pendingCoverPreviewUrl);
  const headline = studio?.network?.headline || '';
  const avatarFilePreview = fileChip(pendingAvatarFile, '👤');
  const seedStudioHtml =
    selected &&
    statusPostStudioHtml({
      idPrefix: 'mcSeed',
      title: 'Create post',
      subtitle: 'Caption and media publish to Sarah Status for this seeded account.',
      authorName: selected.displayName,
      authorMeta: `@${selected.slug} · Starter community`,
      authorAvatarUrl: heroPhotoURL || null,
      mediaSlotHtml: `<label class="form-group" style="margin:0;display:block">
          <span class="mc-seed-field-hint" style="display:block;margin-bottom:6px">Image or video (optional)</span>
          <input type="file" id="mcSeedPostMedia" class="form-control" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" />
        </label>`,
    });
  const coverFilePreview = fileChip(pendingCoverFile, '🖼');

  container.innerHTML = `
    ${pageHeader(
      'Seeded Profiles',
      'Select a starter Sarah account, update avatar & banner, then publish Status posts with image or video.',
      '<span class="ops-tag">Starter community</span>'
    )}
    <style>
      .mc-seed-layout{display:grid;grid-template-columns:minmax(220px,.9fr) minmax(360px,1.4fr);gap:16px;align-items:start}
      @media (max-width:900px){.mc-seed-layout{grid-template-columns:1fr}}
      .mc-seed-account-row{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;text-align:left;padding:10px 12px;border:1px solid var(--border-subtle,#e5e7eb);border-radius:8px;background:var(--surface,#fff);cursor:pointer;margin-bottom:8px}
      .mc-seed-account-row.is-selected{border-color:var(--brand,#2563eb);box-shadow:0 0 0 1px var(--brand,#2563eb)}
      .mc-seed-account-name{font-weight:600}
      .mc-seed-profile-panel{padding:0;overflow:hidden;margin-bottom:16px}
      .mc-seed-profile-hero{position:relative;background:#0f172a}
      .mc-seed-cover{height:132px;background-size:cover;background-position:center;background-color:#334155}
      .mc-seed-cover::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 20%,rgba(15,23,42,.75) 100%);pointer-events:none}
      .mc-seed-profile-hero .mc-seed-cover{position:relative}
      .mc-seed-avatar-wrap{position:absolute;left:20px;bottom:16px;width:80px;height:80px;border-radius:50%;border:3px solid var(--bg-card,#fff);overflow:hidden;background:#64748b;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(15,23,42,.35);z-index:1}
      .mc-seed-avatar-img{width:100%;height:100%;object-fit:cover}
      .mc-seed-media-placeholder{color:#fff;font-size:1.6rem;font-weight:700}
      .mc-seed-profile-meta{position:absolute;left:112px;right:16px;bottom:18px;z-index:1;color:#fff}
      .mc-seed-profile-meta strong{display:block;font-size:17px;font-weight:700;text-shadow:0 1px 3px rgba(0,0,0,.35)}
      .mc-seed-profile-meta .mc-seed-profile-sub{font-size:13px;opacity:.92;text-shadow:0 1px 2px rgba(0,0,0,.3)}
      .mc-seed-profile-meta .mc-seed-profile-sub.muted{color:rgba(255,255,255,.88)}
      .mc-seed-profile-state{position:absolute;top:12px;right:12px;z-index:2;display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;max-width:55%}
      .mc-seed-preview-badge{font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:4px 10px;border-radius:999px;color:#1e3a8a;background:#dbeafe;border:1px solid #93c5fd;box-shadow:0 1px 3px rgba(15,23,42,.12)}
      .mc-seed-cover--draft-preview{outline:2px solid color-mix(in srgb,var(--primary,#2563eb) 55%,transparent);outline-offset:-2px}
      .mc-seed-avatar-wrap--draft-preview{outline:2px solid #93c5fd;outline-offset:2px}
      .mc-seed-profile-body{padding:20px}
      .mc-seed-profile-form .mc-seed-upload-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
      @media (max-width:640px){.mc-seed-profile-form .mc-seed-upload-row{grid-template-columns:1fr}}
      .mc-seed-profile-form input[type="file"].form-control,.mc-seed-compose-form input[type="file"].form-control{padding:10px 12px;font-size:13px;background:color-mix(in srgb,var(--bg-elevated,#f8fafc) 80%,var(--bg-card,#fff));cursor:pointer}
      .mc-seed-profile-form input[type="file"].form-control::file-selector-button,.mc-seed-compose-form input[type="file"].form-control::file-selector-button{margin-right:12px;padding:6px 14px;border:0;border-radius:6px;font-size:12px;font-weight:600;color:#fff;background:var(--primary,#2563eb);cursor:pointer}
      .mc-seed-profile-actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:16px 20px;border-top:1px solid var(--border-color,#e5e7eb);background:var(--bg-elevated,#f8fafc)}
      .mc-seed-profile-actions .mc-seed-profile-actions-main{display:flex;flex-wrap:wrap;gap:10px}
      .mc-seed-profile-actions .btn-primary,.mc-seed-profile-actions .btn-primary:hover{min-width:160px;padding:10px 18px;font-weight:600}
      ${statusPostStudioStyles()}
      .mc-seed-post-studio{padding:12px 16px 0}
      .mc-seed-field-hint{margin:0;font-size:12px;line-height:1.45;color:var(--text-muted,var(--text-secondary))}
      .mc-seed-media-chip{display:flex;align-items:center;gap:10px;margin-top:10px;padding:10px 12px;border-radius:10px;border:1px solid color-mix(in srgb,var(--primary,#2563eb) 25%,var(--border-color,#e5e7eb));background:color-mix(in srgb,var(--primary,#2563eb) 6%,var(--bg-card,#fff))}
      .mc-seed-media-chip-icon{width:36px;height:36px;display:grid;place-items:center;border-radius:8px;background:var(--bg-card,#fff);font-size:14px}
      .mc-seed-media-chip-text{font-size:13px;line-height:1.35}
      .mc-seed-recent{padding:4px 20px 20px;border-top:1px solid var(--border-color,#e5e7eb);margin-top:8px}
      .mc-seed-recent-title{margin:8px 0 12px;font-size:13px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:var(--text-secondary)}
      .mc-seed-post-list{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:10px}
      .mc-seed-post-item{padding:12px 14px;border-radius:10px;border:1px solid var(--border-color,#e5e7eb);background:var(--bg-card,#fff);transition:border-color .15s,box-shadow .15s}
      .mc-seed-post-item:hover{border-color:color-mix(in srgb,var(--primary,#2563eb) 35%,var(--border-color,#e5e7eb));box-shadow:0 2px 8px rgba(15,23,42,.06)}
      .mc-seed-post-item-head{margin-bottom:6px}
      .mc-seed-post-item-body{margin:0;font-size:14px;line-height:1.45;color:var(--text-primary)}
      .mc-seed-post-pill{display:inline-flex;align-items:center;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase}
      .mc-seed-post-pill--scheduled{color:#b45309;background:#fef3c7;border:1px solid #fde68a}
      .mc-seed-post-pill--published{color:#047857;background:#d1fae5;border:1px solid #a7f3d0}
      .mc-seed-post-pill--draft{color:#475569;background:#f1f5f9;border:1px solid #e2e8f0}
      .mc-seed-post-empty{font-size:14px}
    </style>
    <div class="mc-po-stats" style="margin-bottom:16px;display:flex;gap:12px;flex-wrap:wrap">
      <div class="panel-card mc-po-panel" style="min-width:120px"><strong>${overview.accountCount || 0}</strong><div class="muted">Profiles</div></div>
      <div class="panel-card mc-po-panel" style="min-width:120px"><strong>${overview.byState?.active || 0}</strong><div class="muted">Active</div></div>
    </div>
    <div class="mc-seed-layout">
      <div class="panel-card mc-po-panel">
        <h3 class="mc-po-panel-title">Accounts</h3>
        <div class="mc-seed-account-list">
          ${accounts
            .map(
              (a) => `
            <button type="button" class="mc-seed-account-row${a.uid === selectedUid ? ' is-selected' : ''}" data-uid="${escapeHtml(a.uid)}">
              <span class="mc-seed-account-name">${escapeHtml(a.displayName)}</span>
              <span class="muted">@${escapeHtml(a.slug)} · ${escapeHtml(a.category)}</span>
              ${stateBadge(a.state)}
            </button>`
            )
            .join('') || emptyState(listRes.error || 'No seeded profiles yet.')}
        </div>
      </div>
      <div>
        ${
          selected
            ? `
        <div class="panel-card mc-po-panel mc-seed-profile-panel">
          <div class="mc-seed-profile-hero">
            <span class="mc-seed-profile-state">${stateBadge(selected.state)}${showVisualPreviewBadge ? '<span class="mc-seed-preview-badge">Unsaved preview</span>' : ''}</span>
            <div class="mc-seed-cover${pendingCoverPreviewUrl ? ' mc-seed-cover--draft-preview' : ''}"${coverStyle(heroCoverURL)}></div>
            <div class="mc-seed-avatar-wrap${pendingAvatarPreviewUrl ? ' mc-seed-avatar-wrap--draft-preview' : ''}">${avatarImg(heroPhotoURL, selected.displayName)}</div>
            <div class="mc-seed-profile-meta">
              <strong>${escapeHtml(selected.displayName)}</strong>
              <div class="mc-seed-profile-sub muted">@${escapeHtml(selected.slug)}${headline ? ` · ${escapeHtml(headline)}` : ''}</div>
            </div>
          </div>
          <div class="mc-seed-profile-body">
            <div class="mc-po-form mc-seed-profile-form">
              <div class="mc-seed-upload-row">
                <div class="form-group">
                  <label for="mcSeedAvatarFile">Avatar</label>
                  <input type="file" id="mcSeedAvatarFile" class="form-control" accept="image/jpeg,image/png,image/webp,image/gif" />
                  <p class="mc-seed-field-hint">Square JPG or PNG, at least 400×400.</p>
                  ${avatarFilePreview}
                </div>
                <div class="form-group">
                  <label for="mcSeedCoverFile">Banner</label>
                  <input type="file" id="mcSeedCoverFile" class="form-control" accept="image/jpeg,image/png,image/webp,image/gif" />
                  <p class="mc-seed-field-hint">Wide image, about 3:1 (e.g. 1200×400).</p>
                  ${coverFilePreview}
                </div>
              </div>
            </div>
          </div>
          <div class="mc-seed-profile-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="mcSeedPause">${selected.state === 'paused' ? 'Activate account' : 'Pause account'}</button>
            <div class="mc-seed-profile-actions-main">
              <button type="button" class="btn btn-primary" id="mcSeedSaveVisuals">Save avatar &amp; banner</button>
            </div>
          </div>
        </div>
        <div class="panel-card mc-po-panel">
          <div class="mc-seed-post-studio">${seedStudioHtml || ''}</div>
          <div class="mc-seed-recent">
            <h4 class="mc-seed-recent-title">Recent posts</h4>
            <div id="mcSeedPostList"></div>
          </div>
        </div>`
            : `<div class="panel-card mc-po-panel">${emptyState('Select a seeded profile.')}</div>`
        }
      </div>
    </div>`;

  container.querySelectorAll('.mc-seed-account-row').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedUid = btn.getAttribute('data-uid');
      pendingPostMedia = null;
      clearPendingVisuals();
      renderMcStatusSeedAccounts(container);
    });
  });

  if (!selected) return;

  const postHost = container.querySelector('#mcSeedPostList');
  void renderPostList(postHost, selected.uid);

  const postStudioHost = container.querySelector('.mc-seed-post-studio');
  let postStudio = null;
  if (postStudioHost && selected) {
    postStudio = bindStatusPostStudio(postStudioHost, {
      getAuthor: () => ({
        name: selected.displayName,
        meta: `@${selected.slug} · Starter community`,
        avatarUrl: pendingAvatarPreviewUrl || savedPhotoURL || null,
      }),
      getLocalMedia: () => ({
        file: pendingPostMedia,
        kind: pendingPostMedia?.type?.startsWith('video/') ? 'video' : 'image',
      }),
      onSubmit: async ({ body, scheduledAt, publish }) => {
        if (!body && !pendingPostMedia) {
          showToast('Add a caption or media', 'error');
          throw new Error('empty');
        }
        let imageUrl = null;
        let videoUrl = null;
        if (pendingPostMedia) {
          const up = await uploadSeedPostMedia(selected.uid, pendingPostMedia);
          if (up.error) {
            showToast(up.error, 'error');
            throw new Error(up.error);
          }
          const url = up.data?.data?.attachment?.url || up.data?.attachment?.url;
          if (!url) {
            showToast('Media upload failed', 'error');
            throw new Error('upload');
          }
          if (pendingPostMedia.type.startsWith('video/')) videoUrl = url;
          else imageUrl = url;
        }
        const res = await publishStatusSeedPost(selected.uid, {
          body: body || '',
          publish,
          scheduledAt: scheduledAt || undefined,
          imageUrl,
          videoUrl,
          contentKind: 'post',
        });
        if (res.error) {
          showToast(res.error, 'error');
          throw new Error(res.error);
        }
        showToast(publish === 'schedule' ? 'Post scheduled' : 'Published to Status', 'success');
        pendingPostMedia = null;
        postStudio?.clearBody?.();
        const fileInput = container.querySelector('#mcSeedPostMedia');
        if (fileInput) fileInput.value = '';
        postStudio?.refreshPreview?.();
        void renderPostList(postHost, selected.uid);
      },
    });
    container.querySelector('#mcSeedPostMedia')?.addEventListener('change', (e) => {
      pendingPostMedia = e.target.files?.[0] || null;
      postStudio?.refreshPreview?.();
    });
  }

  container.querySelector('#mcSeedAvatarFile')?.addEventListener('change', (e) => {
    assignPendingAvatar(e.target.files?.[0] || null);
    renderMcStatusSeedAccounts(container);
  });

  container.querySelector('#mcSeedCoverFile')?.addEventListener('change', (e) => {
    assignPendingCover(e.target.files?.[0] || null);
    renderMcStatusSeedAccounts(container);
  });

  container.querySelector('#mcSeedSaveVisuals')?.addEventListener('click', async () => {
    const avatarFile = pendingAvatarFile || container.querySelector('#mcSeedAvatarFile')?.files?.[0];
    const coverFile = pendingCoverFile || container.querySelector('#mcSeedCoverFile')?.files?.[0];
    if (!avatarFile && !coverFile) {
      return showToast('Choose an avatar and/or banner file', 'error');
    }
    if (avatarFile) {
      const res = await uploadSeedAvatar(selected.uid, avatarFile);
      if (res.error) return showToast(res.error, 'error');
    }
    if (coverFile) {
      const res = await uploadSeedCover(selected.uid, coverFile);
      if (res.error) return showToast(res.error, 'error');
    }
    showToast('Profile images updated', 'success');
    clearPendingVisuals();
    renderMcStatusSeedAccounts(container);
  });

  container.querySelector('#mcSeedPause')?.addEventListener('click', async () => {
    const fn = selected.state === 'paused' ? activateStatusSeedAccount : pauseStatusSeedAccount;
    const res = await fn(selected.uid);
    if (res.error) return showToast(res.error, 'error');
    showToast(selected.state === 'paused' ? 'Account activated' : 'Account paused', 'success');
    renderMcStatusSeedAccounts(container);
  });

}