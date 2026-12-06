import { escapeHtml, formatNumber, loadingState, pageHeader, emptyState } from '../ui.js';
import { fetchPlatformCommandOverview } from '../services/platformGovernanceClient.js';
import { navigateTo } from '../router.js';

function unwrapOverview(payload) {
  if (!payload) return null;
  return payload.data ?? payload;
}

function formatZarFromCents(cents) {
  if (cents == null || Number.isNaN(Number(cents))) return '—';
  const n = Number(cents) / 100;
  return `R${formatNumber(Math.round(n))}`;
}

function availabilityNote(meta, users) {
  const parts = [];
  if (meta?.partialNotes?.length) parts.push(...meta.partialNotes);
  if (users?.availability === 'partial') {
    parts.push(`Consumer counts capped at ${users.profileScanCap} profiles.`);
  }
  return parts.filter(Boolean).join(' ');
}

/**
 * MC-PO-01 — Sarah App growth + RS02 panel (embed on main dashboard).
 */
export function renderSarahAppDashboardPanel(overviewPayload, error) {
  const overview = unwrapOverview(overviewPayload);
  if (!overview && error) {
    return `
      <section class="panel-card mc-sarah-app-dash" aria-label="Sarah App Dashboard">
        <div class="panel-header">
          <h3><i class="fa-solid fa-mobile-screen"></i> Sarah App Dashboard</h3>
          <span class="ops-tag">MC-PO-01</span>
        </div>
        <p class="panel-hint mc-sarah-app-dash-error"><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(error)}</p>
      </section>`;
  }
  if (!overview) return '';

  const growth = overview.growth || {};
  const users = growth.sarahAppUsers || {};
  const rs02 = overview.rs02 || {};
  const subs = rs02.subscriptions || {};
  const rev = rs02.revenue || {};
  const byTier = subs.byTier || {};
  const note = availabilityNote(overview.meta, users);

  return `
    <section class="panel-card mc-sarah-app-dash" aria-label="Sarah App Dashboard">
      <div class="panel-header">
        <h3><i class="fa-solid fa-mobile-screen"></i> Sarah App Dashboard</h3>
        <span class="ops-tag">MC-PO-01 · ${escapeHtml(overview.period || growth.period || '30d')}</span>
      </div>
      <p class="panel-hint">Registered Sarah App consumers and RS02 subscription rollups — not tenant portal CRM users.</p>
      <div class="kpi-grid kpi-grid-ops">
        <div class="kpi-card"><div class="label">Registered users</div><div class="value">${formatNumber(users.totalRegistered ?? 0)}</div></div>
        <div class="kpi-card"><div class="label">New (${escapeHtml(growth.period || '30d')})</div><div class="value">${formatNumber(users.newInPeriod ?? 0)}</div></div>
        <div class="kpi-card"><div class="label">Active (${escapeHtml(growth.period || '30d')})</div><div class="value">${formatNumber(users.activeInPeriod ?? 0)}</div></div>
        <div class="kpi-card"><div class="label">New today</div><div class="value">${formatNumber(users.newToday ?? 0)}</div></div>
        <div class="kpi-card"><div class="label">Onboarding done</div><div class="value">${formatNumber(users.onboardingCompleted ?? 0)}</div></div>
        <div class="kpi-card"><div class="label">Paid RS02 (active)</div><div class="value">${formatNumber(subs.paidActive ?? 0)}</div></div>
        <div class="kpi-card"><div class="label">MRR estimate</div><div class="value">${formatZarFromCents(rev.mrrEstimateCents)}</div></div>
        <div class="kpi-card"><div class="label">Payments in period</div><div class="value">${formatNumber(rev.paymentsCountInPeriod ?? 0)}</div></div>
      </div>
      <div class="mc-sarah-app-tier-row">
        ${['free', 'plus', 'premium', 'ultimate'].map((t) => `<span class="ops-tag">${escapeHtml(t)}: ${formatNumber(byTier[t] ?? 0)}</span>`).join('')}
      </div>
      <p class="panel-hint mc-sarah-app-dash-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-nav="mcPlatformUsers"><i class="fa-solid fa-users"></i> Sarah Users</button>
        <button type="button" class="btn btn-secondary btn-sm" data-nav="mcPlatformMonitor"><i class="fa-solid fa-heart-pulse"></i> App Monitor</button>
        <button type="button" class="btn btn-link btn-sm" data-nav="mcSarahAppDashboard">Open full dashboard</button>
      </p>
      ${note ? `<p class="panel-hint">${escapeHtml(note)}</p>` : ''}
    </section>`;
}

export function bindSarahAppDashboardEvents(container) {
  container.querySelectorAll('.mc-sarah-app-dash [data-nav]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const page = btn.getAttribute('data-nav');
      if (page) navigateTo(page);
    });
  });
}

let sarahAppDashPeriod = localStorage.getItem('mc-sarah-app-period') || '30d';

export async function renderMcSarahAppDashboard(container) {
  container.innerHTML = loadingState('Loading Sarah App Dashboard…');
  const { data, error } = await fetchPlatformCommandOverview(sarahAppDashPeriod);
  const overview = unwrapOverview(data);

  if (!overview && error) {
    container.innerHTML =
      pageHeader('Sarah App Dashboard', 'Consumer growth, engagement and RS02 revenue.', '<span class="ops-tag">MC-PO-01</span>') +
      emptyState(error);
    return;
  }

  const growth = overview?.growth || {};
  const users = growth.sarahAppUsers || {};
  const engagement = growth.engagement || {};
  const orgs = growth.organisations || {};
  const rs02 = overview?.rs02 || {};
  const network = overview?.network;

  container.innerHTML = `
    ${pageHeader('Sarah App Dashboard', 'Sarah App consumer census and RS02 monetisation (read-only).', '<span class="ops-tag">MC-PO-01</span>')}
  <div class="mc-po-period-toolbar">
    <label for="mcSarahAppPeriod" class="panel-hint">Period</label>
    <select id="mcSarahAppPeriod" class="form-control form-control-sm">
      ${['7d', '30d', '90d']
        .map((p) => `<option value="${p}"${p === sarahAppDashPeriod ? ' selected' : ''}>${p}</option>`)
        .join('')}
    </select>
    <button type="button" class="btn btn-secondary btn-sm" id="mcSarahAppRefresh"><i class="fa-solid fa-rotate"></i> Refresh</button>
  </div>
  ${renderSarahAppDashboardPanel(overview, null)}
  <div class="panel-card" style="margin-top:1rem">
    <div class="panel-header"><h3>Engagement</h3></div>
    <div class="kpi-grid kpi-grid-ops">
      <div class="kpi-card"><div class="label">Status posts (published)</div><div class="value">${formatNumber(engagement.statusPostsPublished ?? 0)}</div></div>
      <div class="kpi-card"><div class="label">Platform events</div><div class="value">${formatNumber(engagement.platformEventsInPeriod ?? '—')}</div></div>
      <div class="kpi-card"><div class="label">Network entities</div><div class="value">${formatNumber(orgs.networkEntitiesListed ?? network?.entities?.listed ?? '—')}</div></div>
    </div>
  </div>`;

  bindSarahAppDashboardEvents(container);
  container.querySelector('#mcSarahAppPeriod')?.addEventListener('change', (e) => {
    sarahAppDashPeriod = e.target.value || '30d';
    localStorage.setItem('mc-sarah-app-period', sarahAppDashPeriod);
    renderMcSarahAppDashboard(container);
  });
  container.querySelector('#mcSarahAppRefresh')?.addEventListener('click', () => renderMcSarahAppDashboard(container));
}