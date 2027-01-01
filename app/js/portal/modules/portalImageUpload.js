/**
 * Shared image URL + device upload control with live preview (Discover, Status, …).
 */
import { escapeHtml } from '../../admin/ui.js';
import { uploadNetworkListingMediaFile } from '../api.js';
import { resolveDiscoverProductDisplayUrl, resolveListingMediaDisplayUrl } from '../../shared/listingMediaUrl.js';

function displaySrc(url) {
  return resolveDiscoverProductDisplayUrl(url) || resolveListingMediaDisplayUrl(url);
}

function isGalleryTileWrapper(el) {
  return el?.closest?.('[data-gallery-tile="1"]') != null;
}

function galleryTilePlaceholderHtml() {
  return `<span class="snet-gallery-tile-placeholder"><i class="fa-solid fa-camera" aria-hidden="true"></i><span>Add photo</span></span>`;
}

function showGalleryTileEmpty(preview) {
  if (!preview) return;
  preview.hidden = false;
  preview.removeAttribute('hidden');
  preview.classList.add('is-empty');
  preview.classList.remove('is-error');
  preview.innerHTML = galleryTilePlaceholderHtml();
}

function setPreviewMedia(preview, url, mediaKind = 'image') {
  if (!preview) return;
  preview.innerHTML = '';
  if (!url) {
    if (isGalleryTileWrapper(preview)) {
      showGalleryTileEmpty(preview);
      return;
    }
    preview.hidden = true;
    preview.setAttribute('hidden', '');
    preview.classList.add('is-empty');
    return;
  }
  preview.classList.remove('is-empty');
  preview.hidden = false;
  preview.removeAttribute('hidden');
  const src = displaySrc(url);
  if (mediaKind === 'video') {
    const v = document.createElement('video');
    v.src = src;
    v.controls = true;
    v.muted = true;
    v.playsInline = true;
    v.preload = 'metadata';
    preview.appendChild(v);
    return;
  }
  const img = document.createElement('img');
  img.alt = '';
  img.loading = 'lazy';
  img.referrerPolicy = 'no-referrer';
  img.src = src;
  img.addEventListener('error', () => {
    preview.classList.add('is-error');
    if (!preview.querySelector('[data-img-preview-fallback]')) {
      const note = document.createElement('span');
      note.dataset.imgPreviewFallback = '1';
      note.className = 'snet-img-upload-preview-fallback';
      note.textContent = 'Preview could not load — save and publish, then check Sarah Status.';
      preview.appendChild(note);
    }
  });
  preview.appendChild(img);
}

function setPreviewImage(preview, url) {
  setPreviewMedia(preview, url, 'image');
}

function mediaKindFromMime(mimeType) {
  return String(mimeType || '').toLowerCase().startsWith('video/') ? 'video' : 'image';
}

export function statusPostMediaControlHtml(urlValue = '') {
  return imageUploadControlHtml(urlValue, {
    variant: 'tile',
    showUrl: false,
    uploadKind: 'status',
    accept: 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm',
    maxMb: 10,
  });
}

/** Discover profile gallery — full square tile, click anywhere to pick a file. */
export function galleryImageUploadControlHtml(urlValue = '', opts = {}) {
  return imageUploadControlHtml(urlValue, { ...opts, variant: 'tile', showUrl: false, galleryTile: true });
}

/**
 * @param {string} urlValue
 * @param {{ disabled?: boolean, id?: string, variant?: 'logo'|'cover'|'tile'|'compact', showUrl?: boolean, accept?: string, uploadKind?: string, maxMb?: number, galleryTile?: boolean }} [opts]
 */
export function imageUploadControlHtml(urlValue = '', opts = {}) {
  const {
    disabled = false,
    id = '',
    variant = 'tile',
    showUrl = true,
    accept = 'image/jpeg,image/png,image/webp',
    uploadKind = 'listing',
    maxMb = uploadKind === 'status' ? 10 : 5,
    galleryTile = false,
  } = opts;
  const url = String(urlValue || '').trim();
  const hasUrl = Boolean(url);
  const idAttr = id ? ` id="${escapeHtml(id)}"` : '';
  const src = hasUrl ? displaySrc(url) : '';

  if (galleryTile) {
    const previewInner = hasUrl
      ? `<img src="${escapeHtml(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`
      : galleryTilePlaceholderHtml();
    const urlStore = hasUrl
      ? `<input type="hidden" data-img-url data-img-url-hidden value="${escapeHtml(url)}" />`
      : '';
    return `
    <div class="snet-img-upload snet-img-upload--${variant} snet-img-upload--gallery-tile" data-img-upload data-gallery-tile="1" data-upload-kind="${escapeHtml(uploadKind)}" data-max-mb="${maxMb}">
      ${
        disabled
          ? `<div class="snet-img-upload-preview${hasUrl ? '' : ' is-empty'}" data-img-preview>${previewInner}</div>`
          : `<label class="snet-gallery-tile-hit" data-img-upload-trigger>
        <div class="snet-img-upload-preview${hasUrl ? '' : ' is-empty'}" data-img-preview>${previewInner}</div>
        <input type="file" data-img-file accept="${escapeHtml(accept)}" hidden />
      </label>`
      }
      ${urlStore}
      <div class="snet-img-upload-status" data-img-status hidden></div>
    </div>`;
  }

  return `
    <div class="snet-img-upload snet-img-upload--${variant}" data-img-upload data-upload-kind="${escapeHtml(uploadKind)}" data-max-mb="${maxMb}">
      <div class="snet-img-upload-preview${hasUrl ? '' : ' is-empty'}" data-img-preview ${hasUrl ? '' : 'hidden'}>
        ${hasUrl ? `<img src="${escapeHtml(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : ''}
      </div>
      ${
        showUrl
          ? `<div class="snet-img-upload-row">
        <input type="text"${idAttr} class="snet-img-upload-url" data-img-url value="${escapeHtml(url)}" placeholder="https://… or upload a file" ${disabled ? 'disabled' : ''} inputmode="url" autocomplete="off" />
        ${
          disabled
            ? ''
            : `<label class="btn btn-secondary btn-sm snet-img-upload-btn" data-img-upload-trigger>
          <i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> Upload
          <input type="file" data-img-file accept="${escapeHtml(accept)}" hidden />
        </label>`
        }
      </div>`
          : disabled
            ? ''
            : `<label class="btn btn-secondary btn-sm snet-img-upload-btn snet-img-upload-btn--solo" data-img-upload-trigger>
        <i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> Upload image
        <input type="file" data-img-file accept="${escapeHtml(accept)}" hidden />
      </label>`
      }
      <div class="snet-img-upload-status" data-img-status hidden></div>
    </div>`;
}

export function syncImageUploadPreview(wrapper) {
  if (!wrapper) return;
  const urlInput = wrapper.querySelector('[data-img-url]');
  const hidden = wrapper.querySelector('[data-img-url-hidden]');
  const kindHidden = wrapper.querySelector('[data-media-kind-hidden]');
  const preview = wrapper.querySelector('[data-img-preview]');
  const status = wrapper.querySelector('[data-img-status]');
  const url = (urlInput?.value || hidden?.value || '').trim();
  if (!preview) return;
  if (!url) {
    if (wrapper.dataset.galleryTile === '1') {
      showGalleryTileEmpty(preview);
      if (kindHidden) kindHidden.value = '';
      if (status) {
        status.hidden = true;
        status.textContent = '';
      }
      return;
    }
    preview.hidden = true;
    preview.setAttribute('hidden', '');
    preview.classList.add('is-empty');
    preview.classList.remove('is-error');
    preview.innerHTML = '';
    if (kindHidden) kindHidden.value = '';
    if (status) {
      status.hidden = true;
      status.textContent = '';
    }
    return;
  }
  preview.classList.remove('is-error');
  const kind = kindHidden?.value === 'video' ? 'video' : 'image';
  setPreviewMedia(preview, url, kind);
}

/**
 * @param {HTMLElement} root
 * @param {string} companyId
 * @param {{ onUploaded?: (wrapper: HTMLElement) => void }} [opts]
 */
export function bindImageUploads(root, companyId, opts = {}) {
  if (!root || !companyId) return;
  root.querySelectorAll('[data-img-upload]').forEach((wrapper) => {
    if (wrapper.dataset.imgBound === '1') return;
    wrapper.dataset.imgBound = '1';

    const urlInput = wrapper.querySelector('[data-img-url]');
    const fileInput = wrapper.querySelector('[data-img-file]');
    const trigger = wrapper.querySelector('[data-img-upload-trigger]');
    const status = wrapper.querySelector('[data-img-status]');

    urlInput?.addEventListener('input', () => syncImageUploadPreview(wrapper));

    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;
      const uploadKind = wrapper.dataset.uploadKind || opts.kind || 'listing';
      const maxMb = Number(wrapper.dataset.maxMb) || (uploadKind === 'status' ? 10 : 5);
      if (file.size > maxMb * 1024 * 1024) {
        if (status) {
          status.hidden = false;
          status.textContent = `File must be ${maxMb} MB or smaller.`;
        }
        return;
      }
      const localKind = mediaKindFromMime(file.type);
      let blobUrl = '';
      try {
        blobUrl = URL.createObjectURL(file);
        const preview = wrapper.querySelector('[data-img-preview]');
        if (preview) {
          preview.classList.remove('is-empty', 'is-error');
          preview.hidden = false;
          preview.removeAttribute('hidden');
          setPreviewMedia(preview, blobUrl, localKind);
        }
      } catch {
        /* ignore */
      }
      if (trigger) trigger.classList.add('is-loading');
      if (status) {
        status.hidden = false;
        status.textContent = 'Uploading…';
      }
      const res = await uploadNetworkListingMediaFile(companyId, file, { kind: uploadKind });
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      if (trigger) trigger.classList.remove('is-loading');
      if (res.error) {
        const msg = typeof res.error === "string" ? res.error : res.error?.message || "Upload failed.";
        if (status) status.textContent = msg;
        opts.onUploadError?.(msg, wrapper);
        syncImageUploadPreview(wrapper);
        return;
      }
      const publicUrl = res.data?.publicUrl;
      if (urlInput && publicUrl) urlInput.value = publicUrl;
      else if (!urlInput && publicUrl) {
        let hidden = wrapper.querySelector('[data-img-url-hidden]');
        if (!hidden) {
          hidden = document.createElement('input');
          hidden.type = 'hidden';
          hidden.dataset.imgUrlHidden = '1';
          wrapper.appendChild(hidden);
        }
        hidden.value = publicUrl;
      }
      let kindHidden = wrapper.querySelector('[data-media-kind-hidden]');
      if (!kindHidden) {
        kindHidden = document.createElement('input');
        kindHidden.type = 'hidden';
        kindHidden.dataset.mediaKindHidden = '1';
        wrapper.appendChild(kindHidden);
      }
      kindHidden.value = mediaKindFromMime(file.type);
      syncImageUploadPreview(wrapper);
      if (status) {
        status.hidden = false;
        status.textContent = file.name ? `Uploaded ${file.name}` : 'Uploaded';
      }
      opts.onUploaded?.(wrapper);
    });

    syncImageUploadPreview(wrapper);
  });
}

/** Facebook/Instagram page links preview-block in browsers and are not valid listing images. */
export function isBlockedImageHotlink(value) {
  const v = String(value || "").trim();
  if (!v) return false;
  try {
    const u = new URL(v, window.location.origin);
    const host = u.hostname.toLowerCase();
    if (/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)instagram\.com$/.test(host)) return true;
    if (host.includes('facebook.com') && /photo\.php/i.test(u.pathname)) return true;
  } catch {
    /* ignore */
  }
  return false;
}

/** Logo/cover/gallery values accepted by listing profile validation. */
export function isAcceptedListingMediaUrl(value) {
  const v = String(value || "").trim();
  if (!v || isBlockedImageHotlink(v)) return false;
  if (/^https:\/\//i.test(v)) return true;
  if (/^\/api\/network\/v1\/listing-media\//i.test(v)) return true;
  if (/^assets\//i.test(v)) return true;
  return false;
}

export function listingMediaValidationMessage(value, label = 'Image') {
  const v = String(value || '').trim();
  if (!v) return null;
  if (isBlockedImageHotlink(v)) {
    return `${label}: Facebook or Instagram links cannot be used here. Click Upload and choose the file from your device.`;
  }
  if (!isAcceptedListingMediaUrl(v)) {
    return `${label}: upload a file or paste a direct https image link (ends in .jpg, .png, or .webp).`;
  }
  return null;
}

/** Read image URL from an upload control (url input or hidden after solo upload). */
export function readImageUploadUrl(wrapper) {
  if (!wrapper) return '';
  const urlInput = wrapper.querySelector('[data-img-url]');
  if (urlInput) return urlInput.value.trim();
  return wrapper.querySelector('[data-img-url-hidden]')?.value?.trim() || '';
}
