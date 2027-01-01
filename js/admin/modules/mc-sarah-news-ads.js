import { escapeHtml, pageHeader, loadingState, emptyState, showToast } from '../ui.js';
import {
  fetchGovernanceSarahNewsAds,
  postGovernanceSarahNewsAd,
  patchGovernanceSarahNewsAd,
} from '../services/platformGovernanceClient.js';

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function renderMcSarahNewsAds(container) {
  container.innerHTML = loadingState('Loading Sarah News ads…');
  const { data, error } = await fetchGovernanceSarahNewsAds();
  const list = data?.data?.ads || [];

  container.innerHTML = `
    ${pageHeader(
      'Sarah News ads',
      'Create sponsored flyers and stories for the Sarah News feed. Published ads appear between news sections.',
      '<span class="ops-tag">SN-ADS</span>'
    )}
    <div class="panel-card mc-po-panel" style="margin-bottom:16px">
      <h3 class="mc-po-panel-title">New ad</h3>
      <div class="mc-po-form">
        <div class="form-group">
          <label for="mcAdType">Format</label>
          <select id="mcAdType" class="form-control">
            <option value="flyer">Flyer (image)</option>
            <option value="story">Sponsored story (news card)</option>
          </select>
        </div>
        <div class="form-group">
          <label for="mcAdTitle">Title (sponsored story)</label>
          <input id="mcAdTitle" class="form-control" autocomplete="off" placeholder="Headline on the card" />
        </div>
        <div class="form-group">
          <label for="mcAdSummary">Summary (sponsored story)</label>
          <textarea id="mcAdSummary" class="form-control" rows="3" placeholder="Short teaser on the card"></textarea>
        </div>
        <div class="form-group">
          <label for="mcAdImageUrl">Image URL</label>
          <input id="mcAdImageUrl" class="form-control" placeholder="https://… or upload below" />
        </div>
        <div class="form-group">
          <label for="mcAdImageFile">Upload image (optional)</label>
          <input id="mcAdImageFile" type="file" accept="image/*" class="form-control" />
        </div>
        <div class="form-group">
          <label for="mcAdClickUrl">Click-through URL</label>
          <input id="mcAdClickUrl" class="form-control" placeholder="https://…" />
        </div>
        <div class="form-group">
          <label for="mcAdPlacement">Placement</label>
          <select id="mcAdPlacement" class="form-control">
            <option value="feed">News feed (between sections)</option>
            <option value="loader">News loader (while briefing loads)</option>
            <option value="all">Feed + loader</option>
          </select>
        </div>
        <div class="form-group">
          <label for="mcAdSort">Sort order (lower = first)</label>
          <input id="mcAdSort" type="number" class="form-control" value="0" />
        </div>
      </div>
      <div class="mc-po-form-actions">
        <button type="button" class="btn btn-primary btn-sm" id="mcAdCreate">Save draft</button>
      </div>
    </div>
    <div class="table-container">
      <table class="org-table">
        <thead><tr><th>Title</th><th>Type</th><th>Placement</th><th>Status</th><th></th></tr></thead>
        <tbody>
          ${list
            .map(
              (a) => `<tr>
            <td>${escapeHtml(a.title || '(Flyer)')}</td>
            <td>${escapeHtml(a.type)}</td>
            <td>${escapeHtml(a.placement)}</td>
            <td>${escapeHtml(a.status)}</td>
            <td>
              ${a.status !== 'published' ? `<button type="button" class="btn btn-secondary btn-sm mc-ad-pub" data-id="${escapeHtml(a.adId)}">Publish</button>` : ''}
              ${a.status === 'published' ? `<button type="button" class="btn btn-ghost btn-sm mc-ad-arch" data-id="${escapeHtml(a.adId)}">Archive</button>` : ''}
            </td>
          </tr>`
            )
            .join('') || `<tr><td colspan="5">${emptyState(error || 'No ads yet.')}</td></tr>`}
        </tbody>
      </table>
    </div>`;

  container.querySelector('#mcAdCreate')?.addEventListener('click', async () => {
    const type = container.querySelector('#mcAdType')?.value || 'flyer';
    let imageUrl = container.querySelector('#mcAdImageUrl')?.value?.trim() || '';
    const file = container.querySelector('#mcAdImageFile')?.files?.[0];
    if (file) {
      try {
        imageUrl = await readImageFile(file);
      } catch (e) {
        showToast(e.message, 'error');
        return;
      }
    }
    const body = {
      type,
      title: container.querySelector('#mcAdTitle')?.value?.trim() || '',
      summary: container.querySelector('#mcAdSummary')?.value?.trim() || '',
      imageUrl,
      clickUrl: container.querySelector('#mcAdClickUrl')?.value?.trim() || '',
      placement: container.querySelector('#mcAdPlacement')?.value || 'feed',
      sortOrder: Number(container.querySelector('#mcAdSort')?.value) || 0,
    };
    const res = await postGovernanceSarahNewsAd(body);
    if (res.error) return showToast(res.error, 'error');
    showToast('Draft saved', 'success');
    renderMcSarahNewsAds(container);
  });

  container.querySelectorAll('.mc-ad-pub').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const res = await patchGovernanceSarahNewsAd(id, { status: 'published' });
      if (res.error) return showToast(res.error, 'error');
      showToast('Published to Sarah News', 'success');
      renderMcSarahNewsAds(container);
    });
  });

  container.querySelectorAll('.mc-ad-arch').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const res = await patchGovernanceSarahNewsAd(id, { status: 'archived' });
      if (res.error) return showToast(res.error, 'error');
      showToast('Archived', 'success');
      renderMcSarahNewsAds(container);
    });
  });
}