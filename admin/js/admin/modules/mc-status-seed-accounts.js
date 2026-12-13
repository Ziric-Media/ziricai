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

const PROGRAMME_ID = 'status_starter_v1';

let selectedUid = null;
/** @type {File|null} */
let pendingPostMedia = null;

function stateBadge(state) {
  if (state === 'paused') return '<span class="ops-tag">Paused</span>';
  if (state === 'archived') return '<span class="ops-tag">Archived</span>';
  return '<span class="ops-tag ops-tag--ok">Active</span>';
}

function avatarImg(url, label) {
  if (!url) {
    return `<div class="mc-seed-media-placeholder" aria-hidden="true">${escapeHtml(label.slice(0, 1))}</div>`;
  }
  return `<img class="mc-seed-avatar-img" src="${escapeHtml(url)}" alt="" loading="lazy" />`;
}

function coverStyle(url) {
  if (!url) return '';
  return ` style="background-image:url('${String(url).replace(/'/g, '%27')}')"`;
}

async function renderPostList(host, uid) {
  if (!host || !uid) return;
  const { data, error } = await fetchStatusSeedPosts(uid);
  const posts = data?.data?.posts || [];
  host.innerHTML = posts.length
    ? `<ul class="mc-seed-post-list">${posts
        .map(
          (p) =>
            `<li><span class="mc-seed-post-status">${escapeHtml(p.status)}</span> ${escapeHtml((p.body || '').slice(0, 120))}${(p.body || '').length > 120 ? '…' : ''}</li>`
        )
        .join('')}</ul>`
    : `<p class="muted">${emptyState(error || 'No posts yet.')}</p>`;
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
  const photoURL = studio?.visuals?.photoURL;
  const coverURL = studio?.visuals?.coverURL;
  const headline = studio?.network?.headline || '';
  const mediaPreview = pendingPostMedia
    ? `<p class="muted" style="margin-top:6px">Attached: <strong>${escapeHtml(pendingPostMedia.name)}</strong> (${Math.round(pendingPostMedia.size / 1024)} KB)</p>`
    : '';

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
      .mc-seed-profile-header{position:relative;border-radius:10px;overflow:hidden;margin-bottom:12px;background:#0f172a}
      .mc-seed-cover{height:100px;background-size:cover;background-position:center;background-color:#334155}
      .mc-seed-avatar-wrap{position:absolute;left:16px;bottom:-28px;width:72px;height:72px;border-radius:50%;border:3px solid var(--surface,#fff);overflow:hidden;background:#64748b;display:flex;align-items:center;justify-content:center}
      .mc-seed-avatar-img{width:100%;height:100%;object-fit:cover}
      .mc-seed-media-placeholder{color:#fff;font-size:1.5rem;font-weight:700}
      .mc-seed-profile-meta{padding:36px 12px 8px}
      .mc-seed-post-list{list-style:none;padding:0;margin:0;font-size:.9rem}
      .mc-seed-post-list li{padding:6px 0;border-bottom:1px solid var(--border-subtle,#eee)}
      .mc-seed-post-status{font-size:.75rem;text-transform:uppercase;opacity:.7;margin-right:6px}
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
        <div class="panel-card mc-po-panel" style="margin-bottom:16px">
          <h3 class="mc-po-panel-title">Profile</h3>
          <div class="mc-seed-profile-header">
            <div class="mc-seed-cover"${coverStyle(coverURL)}></div>
            <div class="mc-seed-avatar-wrap">${avatarImg(photoURL, selected.displayName)}</div>
          </div>
          <div class="mc-seed-profile-meta">
            <strong>${escapeHtml(selected.displayName)}</strong>
            <div class="muted">@${escapeHtml(selected.slug)}${headline ? ` · ${escapeHtml(headline)}` : ''}</div>
          </div>
          <div class="mc-po-form" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div class="form-group">
              <label for="mcSeedAvatarFile">Avatar</label>
              <input type="file" id="mcSeedAvatarFile" class="form-control" accept="image/jpeg,image/png,image/webp,image/gif" />
            </div>
            <div class="form-group">
              <label for="mcSeedCoverFile">Banner</label>
              <input type="file" id="mcSeedCoverFile" class="form-control" accept="image/jpeg,image/png,image/webp,image/gif" />
            </div>
          </div>
          <div class="mc-po-form-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="mcSeedSaveVisuals">Save avatar &amp; banner</button>
            <button type="button" class="btn btn-secondary btn-sm" id="mcSeedPause">${selected.state === 'paused' ? 'Activate account' : 'Pause account'}</button>
          </div>
        </div>
        <div class="panel-card mc-po-panel">
          <h3 class="mc-po-panel-title">Post to Status</h3>
          <p class="muted" style="margin-bottom:10px">Publishing as <strong>${escapeHtml(selected.displayName)}</strong></p>
          <div class="form-group"><label for="mcSeedPostBody">Caption</label><textarea id="mcSeedPostBody" class="form-control" rows="4" placeholder="Write your Status post…"></textarea></div>
          <div class="form-group">
            <label for="mcSeedPostMedia">Image or video (optional)</label>
            <input type="file" id="mcSeedPostMedia" class="form-control" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" />
            ${mediaPreview}
          </div>
          <div class="form-group">
            <label for="mcSeedSchedule">Schedule (optional)</label>
            <input type="datetime-local" id="mcSeedSchedule" class="form-control" />
            <p class="muted" style="margin-top:4px;font-size:.85rem">Leave empty to publish immediately.</p>
          </div>
          <div class="mc-po-form-actions">
            <button type="button" class="btn btn-primary btn-sm" id="mcSeedPublish">Publish</button>
          </div>
          <h4 class="mc-po-panel-title" style="margin-top:20px">Recent posts</h4>
          <div id="mcSeedPostList"></div>
        </div>`
            : `<div class="panel-card mc-po-panel">${emptyState('Select a seeded profile.')}</div>`
        }
      </div>
    </div>`;

  container.querySelectorAll('.mc-seed-account-row').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedUid = btn.getAttribute('data-uid');
      pendingPostMedia = null;
      renderMcStatusSeedAccounts(container);
    });
  });

  if (!selected) return;

  const postHost = container.querySelector('#mcSeedPostList');
  void renderPostList(postHost, selected.uid);

  container.querySelector('#mcSeedPostMedia')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    pendingPostMedia = file || null;
    renderMcStatusSeedAccounts(container);
  });

  container.querySelector('#mcSeedSaveVisuals')?.addEventListener('click', async () => {
    const avatarFile = container.querySelector('#mcSeedAvatarFile')?.files?.[0];
    const coverFile = container.querySelector('#mcSeedCoverFile')?.files?.[0];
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
    renderMcStatusSeedAccounts(container);
  });

  container.querySelector('#mcSeedPause')?.addEventListener('click', async () => {
    const fn = selected.state === 'paused' ? activateStatusSeedAccount : pauseStatusSeedAccount;
    const res = await fn(selected.uid);
    if (res.error) return showToast(res.error, 'error');
    showToast(selected.state === 'paused' ? 'Account activated' : 'Account paused', 'success');
    renderMcStatusSeedAccounts(container);
  });

  container.querySelector('#mcSeedPublish')?.addEventListener('click', async () => {
    const body = container.querySelector('#mcSeedPostBody')?.value?.trim();
    const scheduleRaw = container.querySelector('#mcSeedSchedule')?.value;
    if (!body && !pendingPostMedia) return showToast('Add a caption or media', 'error');

    let imageUrl = null;
    let videoUrl = null;
    if (pendingPostMedia) {
      const up = await uploadSeedPostMedia(selected.uid, pendingPostMedia);
      if (up.error) return showToast(up.error, 'error');
      const url = up.data?.data?.attachment?.url || up.data?.attachment?.url;
      if (!url) return showToast('Media upload failed', 'error');
      if (pendingPostMedia.type.startsWith('video/')) videoUrl = url;
      else imageUrl = url;
    }

    let publish = 'now';
    let scheduledAt = undefined;
    if (scheduleRaw) {
      const t = new Date(scheduleRaw);
      if (Number.isNaN(t.getTime())) return showToast('Invalid schedule time', 'error');
      if (t.getTime() > Date.now() + 5000) {
        publish = 'schedule';
        scheduledAt = t.toISOString();
      }
    }

    const res = await publishStatusSeedPost(selected.uid, {
      body: body || '',
      publish,
      scheduledAt,
      imageUrl,
      videoUrl,
      contentKind: 'post',
    });
    if (res.error) return showToast(res.error, 'error');
    showToast(publish === 'schedule' ? 'Post scheduled' : 'Published to Status', 'success');
    pendingPostMedia = null;
    container.querySelector('#mcSeedPostBody').value = '';
    if (container.querySelector('#mcSeedSchedule')) container.querySelector('#mcSeedSchedule').value = '';
    void renderPostList(postHost, selected.uid);
  });
}