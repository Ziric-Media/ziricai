/**
 * Strict country → region → city pickers for Sarah consumer registration.
 */

function apiBase() {
  if (typeof window === 'undefined') return '';
  const cfg = window.__ZIRICAI_CONFIG__;
  if (cfg?.apiBase !== undefined && cfg.apiBase !== null) return cfg.apiBase;
  const host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return '';
  if (/\.ziricai\.com$/i.test(host) && host !== 'api.ziricai.com') return '';
  return cfg?.sites?.api || 'https://ziricai-production.up.railway.app';
}

async function geoGet(path) {
  const res = await fetch(`${apiBase()}${path}`, { credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Geo request failed (${res.status})`);
  return data;
}

function setSelectOptions(select, options, { placeholder, selected } = {}) {
  if (!select) return;
  const rows = Array.isArray(options) ? options : [];
  const html = [
    `<option value="">${placeholder || 'Select…'}</option>`,
    ...rows.map((o) => {
      const val = escapeAttr(o.code ?? o.name ?? '');
      const label = escapeHtml(o.name ?? o.label ?? val);
      const sel = selected && (selected === o.code || selected === o.name) ? ' selected' : '';
      return `<option value="${val}"${sel}>${label}</option>`;
    }),
  ].join('');
  select.innerHTML = html;
  select.disabled = rows.length === 0 && !placeholder;
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/'/g, '&#39;');
}

function findByName(countries, name) {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return null;
  return countries.find((c) => c.name.toLowerCase() === n) || null;
}

/**
 * @param {HTMLFormElement|null} form
 * @param {object} [prefill]
 */
export async function bindConsumerRegistrationGeo(form, prefill = {}) {
  if (!form || form.dataset.geoBound === '1') return;
  form.dataset.geoBound = '1';

  const countryEl = form.querySelector('[data-geo="country"]');
  const regionWrap = form.querySelector('[data-geo-region-wrap]');
  const regionEl = form.querySelector('[data-geo="region"]');
  const cityEl = form.querySelector('[data-geo="city"]');
  if (!countryEl || !cityEl) return;

  let countries = [];
  let regionRequired = false;

  const loadCountries = async () => {
    const data = await geoGet('/api/public/geo/countries');
    countries = data.countries || [];
    setSelectOptions(countryEl, countries.map((c) => ({ code: c.code, name: c.name })), {
      placeholder: 'Select country…',
      selected: prefill.countryCode || findByName(countries, prefill.country)?.code || '',
    });
  };

  const loadRegions = async (countryCode) => {
    if (!countryCode) {
      regionRequired = false;
      if (regionWrap) regionWrap.hidden = true;
      if (regionEl) {
        regionEl.innerHTML = '<option value="">Select region…</option>';
        regionEl.disabled = true;
      }
      return;
    }
    const data = await geoGet(`/api/public/geo/states?countryCode=${encodeURIComponent(countryCode)}`);
    regionRequired = Boolean(data.regionRequired);
    const states = data.states || [];
    if (regionWrap) regionWrap.hidden = !regionRequired;
    if (regionEl) {
      setSelectOptions(
        regionEl,
        states.map((s) => ({ code: s.code, name: s.name })),
        { placeholder: 'Select province / state / region…', selected: prefill.regionCode || '' }
      );
      regionEl.required = regionRequired;
      regionEl.disabled = !regionRequired;
    }
  };

  const loadCities = async (countryCode, stateCode) => {
    if (!countryCode) {
      setSelectOptions(cityEl, [], { placeholder: 'Select city…' });
      cityEl.disabled = true;
      return;
    }
    if (regionRequired && !stateCode) {
      setSelectOptions(cityEl, [], { placeholder: 'Choose region first…' });
      cityEl.disabled = true;
      return;
    }
    const qs = new URLSearchParams({ countryCode });
    if (stateCode) qs.set('stateCode', stateCode);
    const data = await geoGet(`/api/public/geo/cities?${qs.toString()}`);
    const cities = (data.cities || []).map((c) => ({ code: c.name, name: c.name }));
    setSelectOptions(cityEl, cities, { placeholder: 'Select city…', selected: prefill.city || '' });
    cityEl.disabled = cities.length === 0;
    cityEl.required = cities.length > 0;
  };

  countryEl.addEventListener('change', async () => {
    const code = countryEl.value;
    await loadRegions(code);
    await loadCities(code, regionEl?.value || '');
  });

  regionEl?.addEventListener('change', async () => {
    await loadCities(countryEl.value, regionEl.value);
  });

  try {
    await loadCountries();
    const initialCode =
      prefill.countryCode || findByName(countries, prefill.country)?.code || countryEl.value || '';
    if (initialCode) countryEl.value = initialCode;
    await loadRegions(initialCode);
    const regionCode = prefill.regionCode || regionEl?.value || '';
    if (regionCode && regionEl) regionEl.value = regionCode;
    await loadCities(initialCode, regionCode);
    if (prefill.city && cityEl) cityEl.value = prefill.city;
  } catch (err) {
    console.warn('[registration-geo]', err);
    countryEl.closest('.auth-form')?.setAttribute('data-geo-error', err.message || 'Geo unavailable');
  }
}

export function readConsumerRegistrationGeo(form) {
  if (!form) return {};
  const countryCode = String(form.querySelector('[data-geo="country"]')?.value || '').trim();
  const regionCode = String(form.querySelector('[data-geo="region"]')?.value || '').trim();
  const city = String(form.querySelector('[data-geo="city"]')?.value || '').trim();
  const countryName =
    form.querySelector('[data-geo="country"]')?.selectedOptions?.[0]?.textContent?.trim() || '';
  const regionName =
    form.querySelector('[data-geo="region"]')?.selectedOptions?.[0]?.textContent?.trim() || '';
  return { countryCode, regionCode, city, country: countryName, region: regionName };
}

const PHONE_RE = /^[+]?[\d\s().-]{8,20}$/;

export function validateConsumerRegistrationForm(form) {
  const fd = new FormData(form);
  const firstName = String(fd.get('firstName') || '').trim();
  const lastName = String(fd.get('lastName') || '').trim();
  const phone = String(fd.get('phone') || '').trim();
  if (firstName.length < 2) return { ok: false, error: 'Enter your name (at least 2 characters).' };
  if (lastName.length < 2) return { ok: false, error: 'Enter your surname (at least 2 characters).' };
  if (/\d/.test(firstName) || /\d/.test(lastName)) {
    return { ok: false, error: 'Name and surname cannot contain numbers.' };
  }
  if (!phone) return { ok: false, error: 'Enter your phone number.' };
  if (!PHONE_RE.test(phone) || phone.replace(/\D/g, '').length < 8) {
    return { ok: false, error: 'Enter a valid phone number.' };
  }
  const geo = readConsumerRegistrationGeo(form);
  if (!geo.countryCode) return { ok: false, error: 'Select your country from the list.' };
  const regionWrap = form.querySelector('[data-geo-region-wrap]');
  const regionVisible = regionWrap && !regionWrap.hidden;
  if (regionVisible && !geo.regionCode) {
    return { ok: false, error: 'Select your province, state, or region.' };
  }
  if (!geo.city) return { ok: false, error: 'Select your city from the list.' };
  return {
    ok: true,
    firstName,
    lastName,
    phone,
    ...geo,
  };
}

globalThis.SarahRegistrationGeo = {
  bindConsumerRegistrationGeo,
  readConsumerRegistrationGeo,
  validateConsumerRegistrationForm,
};