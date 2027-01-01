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
  fetchNetworkListing,
} from '../api.js';
import {
  statusPostMediaControlHtml,
  bindImageUploads,
  syncImageUploadPreview,
} from './portalImageUpload.js';
import {
  statusPostStudioHtml,
  statusPostStudioStyles,
  bindStatusPostStudio,
  readPortalImagePreviewUrlFromStudio,
  readStatusPostMediaFromStudio,
} from '../../shared/statusPostStudio.js';
import { resolveListingMediaDisplayUrl } from '../../shared/listingMediaUrl.js';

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
  const thumbUrl = post.imageUrl || post.videoUrl;
  const media = thumbUrl
    ? post.videoUrl
      ? `<video class="snet-status-list-thumb" src="${escapeHtml(resolveListingMediaDisplayUrl(thumbUrl))}" muted playsinline preload="metadata"></video>`
      : `<img class="snet-status-list-thumb" src="${escapeHtml(resolveListingMediaDisplayUrl(thumbUrl))}" alt="" loading="lazy" referrerpolicy="no-referrer" />`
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

/**
 * @param {HTMLElement} container
 */
export async function renderStatusPosts(container) {
  const companyId = state.companyId;
  if (!companyId) {
    container.innerHTML = errorState('No company context — sign in again or pick your workspace.');
    return;
  }
  const canWrite = can(state.profile?.role, 'canManageNetwork');

  const listingRes = await fetchNetworkListing(companyId);
  const listing = listingRes.data?.listing || listingRes.data || {};
  const brandName = listing.displayName || listing.title || companyId;
  const logoUrl = resolveListingMediaDisplayUrl(listing.logoUrl || listing.logoURL || '');

  const studioBlock = canWrite
    ? statusPostStudioHtml({
        idPrefix: 'portalStatus',
        title: 'Create post',
        subtitle: 'Posts appear on Sarah App → Status for consumers who follow your Discover profile.',
        authorName: brandName,
        authorMeta: 'Just now · Public · Sarah Status',
        authorAvatarUrl: logoUrl || null,
        mediaSlotHtml: `<div class="form-group" style="margin:0">
      <label>Photo or video (optional)</label>
      <div id="snetStatusImageUpload">${statusPostMediaControlHtml('')}</div>
    </div>`,
      })
    : '';

  container.innerHTML = `${pageHeader('Sarah Status', 'Create and schedule posts for your company timeline on Sarah.')}
    <style>
      ${statusPostStudioStyles()}
      .snet-status-compose-card{padding:16px 20px 20px}
      .snet-status-compose-card .status-studio-editor{border:none;padding:0}
    </style>
    ${canWrite ? `<section class="rec-card snet-status-compose-card">${studioBlock}</section>` : `<section class="rec-card"><p class="snet-status-ro">You can view Status posts; owners and managers can publish.</p></section>`}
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

  if (canWrite) {
    const studioRoot = container.querySelector('.snet-status-compose-card');
    let studio;
    bindImageUploads(container, companyId, {
      onUploaded: () => {
        studio?.refreshPreview?.();
      },
    });
    studio = bindStatusPostStudio(studioRoot, {
      getAuthor: () => ({
        name: brandName,
        meta: 'Just now · Public · Sarah Status',
        avatarUrl: logoUrl || null,
      }),
      getLocalMedia: () => {
        const media = readStatusPostMediaFromStudio(studioRoot);
        return {
          url: readPortalImagePreviewUrlFromStudio(studioRoot),
          kind: media?.kind || 'image',
          file: null,
        };
      },
      onSubmit: async ({ body, scheduledAt, publish }) => {
        const media = readStatusPostMediaFromStudio(studioRoot);
        const mediaUrl = media?.url || null;
        if (!body && !mediaUrl) {
          showToast('Write a caption or add a photo or video.');
          throw new Error('empty');
        }
        const payload = {
          body,
          ...(media?.kind === 'video' ? { videoUrl: mediaUrl } : { imageUrl: mediaUrl }),
          ...(publish === 'schedule' && scheduledAt ? { scheduledAt } : {}),
        };
        const res = await createStatusPost(companyId, payload);
        if (res.error) {
          showToast(res.error);
          throw new Error(res.error);
        }
        showToast(publish === 'schedule' ? 'Post scheduled.' : 'Published to Sarah Status.');
        studio.clearBody?.();
        const hidden = studioRoot.querySelector('[data-img-url-hidden]');
        const kindHidden = studioRoot.querySelector('[data-media-kind-hidden]');
        if (hidden) hidden.value = '';
        if (kindHidden) kindHidden.value = '';
        const uploadWrap = studioRoot.querySelector('[data-img-upload]');
        if (uploadWrap) syncImageUploadPreview(uploadWrap);
        studio.refreshPreview();
        await loadList();
      },
    });
    studioRoot.querySelector('[data-img-upload]')?.addEventListener('change', () => studio.refreshPreview());
  }

  await loadList();
}