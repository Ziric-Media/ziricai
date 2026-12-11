/**
 * Company Portal — Sarah Status (publish to consumer Status feed).
 */
import { state } from '../core/dataStore.js';
import { escapeHtml, pageHeader, showToast, errorState } from '../../admin/ui.js';
import { can } from '../permissions.js';
import {
  fetchStatusPosts,
  createStatusPost,
  removeStatusPost,
} from '../api.js';
import { imageUploadControlHtml, bindImageUploads } from './portalImageUpload.js';

function fmtWhen(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

function statusPill(status) {
  const tone =
    status === 'published' ? 'success' : status === 'scheduled' ? 'info' : status === 'removed' ? 'danger' : 'neutral';
  return `<span class="rec-pill rec-pill--${tone}">${escapeHtml(status || 'draft')}</span>`;
}

function postRow(post, canWrite) {
  const media = post.imageUrl
    ? `<img class="snet-status-list-thumb" src="${escapeHtml(post.imageUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`
    : '';
  return `<article class="snet-status-list-item" data-post-id="${escapeHtml(post.postId)}">
    ${media}
    <div class="snet-status-list-body">
      <p class="snet-status-list-text">${escapeHtml(post.body || '(Media post)')}</p>
      <p class="snet-status-list-meta">${statusPill(post.status)} · ${escapeHtml(fmtWhen(post.publishedAt || post.scheduledAt || post.createdAt))}</p>
    </div>
    ${
      canWrite && post.status !== 'removed'
        ? `<button type="button" class="btn btn-secondary btn-sm" data-status-remove="${escapeHtml(post.postId)}">Remove</button>`
        : ''
    }
  </article>`;
}

function composeCard(canWrite) {
  if (!canWrite) {
    return `<p class="snet-status-ro">You can view Status posts; owners and managers can publish.</p>`;
  }
  return `<section class="rec-card snet-status-compose-card">
    <h3>New Status post</h3>
    <p class="snet-status-compose-hint">Published posts appear on Sarah App → <strong>Status</strong> for consumers who follow Discover.</p>
    <div class="form-group">
      <label for="snetStatusBody">Caption</label>
      <textarea id="snetStatusBody" rows="4" maxlength="5000" placeholder="Share an update with your customers…"></textarea>
    </div>
    <div class="form-group">
      <label>Photo (optional)</label>
      <div id="snetStatusImageUpload">${imageUploadControlHtml('', { variant: 'tile' })}</div>
    </div>
    <button type="button" class="btn btn-primary" id="snetStatusPublish">Publish to Status</button>
    <p class="snet-status-compose-foot" id="snetStatusPublishStatus" hidden role="status"></p>
  </section>`;
}

/**
 * @param {HTMLElement} container
 */
export async function renderStatusPosts(container) {
  const companyId = state.currentCompanyId;
  if (!companyId) {
    container.innerHTML = errorState('Select a company to manage Status posts.');
    return;
  }
  const canWrite = can('statusPosts', 'write');
  container.innerHTML = `${pageHeader('Sarah Status', 'Posts from your portal appear on the Sarah App Status feed.')}
    ${composeCard(canWrite)}
    <section class="rec-card" id="snetStatusListHost"><p>Loading posts…</p></section>`;

  const listHost = container.querySelector('#snetStatusListHost');
  const loadList = async () => {
    const res = await fetchStatusPosts(companyId);
    if (res.error) {
      listHost.innerHTML = errorState(res.error);
      return;
    }
    const posts = (res.data?.posts || []).filter((p) => p.status !== 'removed');
    listHost.innerHTML = posts.length
      ? `<h3>Your posts</h3><div class="snet-status-list">${posts.map((p) => postRow(p, canWrite)).join('')}</div>`
      : `<h3>Your posts</h3><p class="snet-status-empty">No posts yet. Publish above — they will show on Sarah Status.</p>`;
    listHost.querySelectorAll('[data-status-remove]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const postId = btn.getAttribute('data-status-remove');
        if (!postId || !window.confirm('Remove this post from Status?')) return;
        btn.disabled = true;
        const del = await removeStatusPost(companyId, postId);
        if (del.error) {
          showToast(del.error);
          btn.disabled = false;
          return;
        }
        showToast('Post removed.');
        await loadList();
      });
    });
  };

  bindImageUploads(container, companyId);
  await loadList();

  container.querySelector('#snetStatusPublish')?.addEventListener('click', async () => {
    const statusEl = container.querySelector('#snetStatusPublishStatus');
    const body = container.querySelector('#snetStatusBody')?.value?.trim() || '';
    const imageWrap = container.querySelector('#snetStatusImageUpload [data-img-url]');
    const imageHidden = container.querySelector('#snetStatusImageUpload [data-img-url-hidden]');
    const imageUrl = (imageWrap?.value || imageHidden?.value || '').trim();
    if (!body && !imageUrl) {
      showToast('Write a caption or add a photo.');
      return;
    }
    const btn = container.querySelector('#snetStatusPublish');
    btn.disabled = true;
    if (statusEl) {
      statusEl.hidden = false;
      statusEl.textContent = 'Publishing…';
    }
    const res = await createStatusPost(companyId, { body, imageUrl: imageUrl || null });
    btn.disabled = false;
    if (res.error) {
      if (statusEl) statusEl.textContent = res.error;
      showToast(res.error);
      return;
    }
    if (statusEl) statusEl.textContent = 'Published — visible on Sarah App Status.';
    showToast('Published to Sarah Status.');
    container.querySelector('#snetStatusBody').value = '';
    if (imageWrap) imageWrap.value = '';
    if (imageHidden) imageHidden.value = '';
    await loadList();
  });
}