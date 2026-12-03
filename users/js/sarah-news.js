/**
 * SN-NEWS — Sarah News UI (live RSS via API when signed in).
 */
(function initSarahNews(global) {
  const STORAGE_KEY = 'sarah.news.profile.v1';
  const EDITION_CACHE_KEY = 'sarah.news.edition.v1';
  const EDITION_CACHE_TTL_MS = 4 * 60 * 1000;
  const OPEN_STORY_KEY = 'sarah.news.openStory';
  let activeEdition = null;
  let activeProfile = null;
  let digestScrollTop = 0;
  let feedAds = [];
  let nextAdIdx = 0;
  let infiniteObserver = null;

  const REGIONS = [
    { id: 'za', label: 'South Africa' },
    { id: 'zw', label: 'Zimbabwe' },
    { id: 'africa', label: 'Africa' },
    { id: 'world', label: 'World' },
  ];

  const INTERESTS = [
    { id: 'shorts', label: 'Shorts & trending' },
    { id: 'politics', label: 'Politics' },
    { id: 'business', label: 'Business & finance' },
    { id: 'tech', label: 'Technology & AI' },
    { id: 'sports', label: 'Sports' },
    { id: 'entertainment', label: 'Entertainment' },
    { id: 'health', label: 'Health & science' },
    { id: 'mining', label: 'Mining & resources' },
    { id: 'education', label: 'Education' },
    { id: 'auto', label: 'Automotive' },
    { id: 'religion', label: 'Religion' },
    { id: 'fashion', label: 'Fashion & lifestyle' },
  ];

  const NEWS_LOADER_STEPS = [
    'Reading publisher feeds',
    'Compiling your briefing',
    'Personalising for you',
  ];
  let newsLoaderTimer = null;
  let newsLoaderStep = 0;

  const BRIEFINGS = [
    { id: 'morning', label: 'Morning briefing' },
    { id: 'lunch', label: 'Lunchtime briefing' },
    { id: 'evening', label: 'Evening briefing' },
  ];

  function isLive() {
    return Boolean(global.SarahLive?.isLiveEnabled?.() && global.SarahLive?.fetchSarahNewsEdition);
  }

  function loadLocalProfile() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function saveLocalProfile(profile) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...profile, updatedAt: new Date().toISOString() }));
    } catch {
      /* ignore */
    }
  }

  function defaultProfile() {
    return {
      regions: ['za', 'zw', 'world'],
      interests: ['shorts', 'business', 'tech', 'sports', 'politics'],
      briefings: { morning: true, lunch: true, evening: true },
      breaking: false,
      language: 'en',
    };
  }

  async function syncProfileToCloud(profile) {
    if (!isLive() || !profile?.regions?.length) return profile;
    const saved = await global.SarahLive.saveSarahNewsProfile(profile);
    if (saved.profile?.regions?.length) return saved.profile;
    if (saved.error) global.showProtoToast?.(saved.error);
    return profile;
  }

  async function resolveProfile() {
    const local = loadLocalProfile();
    if (!isLive()) return local;
    const res = await global.SarahLive.fetchSarahNewsProfile();
    if (res.profile?.regions?.length) {
      saveLocalProfile(res.profile);
      return res.profile;
    }
    if (local?.regions?.length) return syncProfileToCloud(local);
    return null;
  }

  function decodePlainText(s) {
    let t = String(s || '');
    t = t
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/gi, "'");
    t = t.replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : _;
    });
    t = t.replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : _;
    });
    return t.replace(/\s+/g, ' ').trim();
  }

  function escapeHtml(s) {
    return String(decodePlainText(s) || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cardTeaser(summary, maxLen = 180) {
    const clean = decodePlainText(summary);
    if (clean.length <= maxLen) return clean;
    const slice = clean.slice(0, maxLen);
    const lastSpace = slice.lastIndexOf(' ');
    return `${(lastSpace > maxLen * 0.55 ? slice.slice(0, lastSpace) : slice).trim()}…`;
  }

  function readerFirstName() {
    const p = global.SarahLive?.getConsumerProfile?.();
    const name = String(p?.preferredName || p?.firstName || '').trim();
    return name.split(/\s+/)[0] || '';
  }

  function greetingForSlot(slot, firstName) {
    const base =
      slot === 'lunch' ? 'Good afternoon' : slot === 'evening' ? 'Good evening' : 'Good morning';
    const who = String(firstName || readerFirstName() || '').trim();
    return who ? `${base}, ${who}` : base;
  }

  function editionFingerprint(profile) {
    const slot = slotForNow();
    return JSON.stringify({
      slot,
      regions: profile?.regions || [],
      interests: profile?.interests || [],
    });
  }

  function loadEditionCache(profile) {
    try {
      const raw = sessionStorage.getItem(EDITION_CACHE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (data.fp !== editionFingerprint(profile)) return null;
      if (!data.edition?.headlines?.length) return null;
      if (Date.now() - Number(data.savedAt || 0) > EDITION_CACHE_TTL_MS) return null;
      return data.edition;
    } catch {
      return null;
    }
  }

  function saveEditionCache(profile, edition) {
    try {
      sessionStorage.setItem(
        EDITION_CACHE_KEY,
        JSON.stringify({ fp: editionFingerprint(profile), edition, savedAt: Date.now() })
      );
    } catch {
      /* ignore */
    }
  }

  function tokenizeHeadline(text) {
    const stop = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'says', 'said']);
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stop.has(w));
  }

  function enrichStoryLocally(story) {
    const pool = [...(activeEdition?.topStories || []), ...(activeEdition?.headlines || [])];
    const facts = decodePlainText(story.summary || '')
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 24 && s.length < 320)
      .slice(0, 3);
    if (!facts.length && story.headline) facts.push(story.headline);
    const tok = new Set(tokenizeHeadline(story.headline));
    const related = [];
    for (const other of pool) {
      if (!other?.storyId || other.storyId === story.storyId) continue;
      const ot = tokenizeHeadline(other.headline);
      let overlap = 0;
      for (const w of tok) if (ot.includes(w)) overlap += 1;
      if (overlap >= 2) related.push(other);
      if (related.length >= 4) break;
    }
    const sources = story.link
      ? [{ publisher: story.publisher || 'Publisher', link: story.link, role: 'primary' }]
      : [];
    return {
      facts,
      timeline: story.publishedAt
        ? [{ at: new Date(story.publishedAt).toISOString(), label: 'Published by source' }]
        : [],
      related: related.map((r) => ({
        storyId: r.storyId,
        headline: r.headline,
        publisher: r.publisher,
      })),
      sources,
    };
  }

  function slotForNow(date = new Date()) {
    const h = date.getHours();
    if (h < 11) return 'morning';
    if (h < 16) return 'lunch';
    return 'evening';
  }

  function storyStatusBadge(story) {
    const status = String(story?.storyStatus || '').toLowerCase();
    if (status === 'updated') return '<span class="snews-badge snews-badge--updated">Updated</span>';
    if (status === 'repeat') return '';
    return '';
  }

  function renderStoryIntelSections(story) {
    const facts = Array.isArray(story.facts) ? story.facts : [];
    const related = Array.isArray(story.related) ? story.related : [];
    const sources = Array.isArray(story.sources) ? story.sources : [];
    const timeline = Array.isArray(story.timeline) ? story.timeline : [];
    const parts = [];
    if (facts.length) {
      parts.push(
        `<section class="snews-intel-block"><h3 class="snews-block-title">Key facts</h3><ul class="snews-facts">${facts
          .map((f) => `<li>${escapeHtml(f)}</li>`)
          .join('')}</ul></section>`
      );
    }
    if (timeline.length) {
      parts.push(
        `<section class="snews-intel-block"><h3 class="snews-block-title">Timeline</h3><ol class="snews-timeline">${timeline
          .map((t) => {
            const when = t.at ? new Date(t.at).toLocaleString() : '';
            return `<li><span class="snews-timeline-when">${escapeHtml(when)}</span> — ${escapeHtml(t.label || '')}</li>`;
          })
          .join('')}</ol></section>`
      );
    }
    if (related.length) {
      parts.push(
        `<section class="snews-intel-block"><h3 class="snews-block-title">Related reporting</h3><ul class="snews-related">${related
          .map(
            (r) =>
              `<li><button type="button" class="snews-related-link" data-news-story="${escapeHtml(r.storyId)}">${escapeHtml(r.headline)}</button> <span class="snews-story-meta">${escapeHtml(r.publisher || '')}</span></li>`
          )
          .join('')}</ul></section>`
      );
    }
    if (sources.length) {
      parts.push(
        `<section class="snews-intel-block"><h3 class="snews-block-title">Sources</h3><ul class="snews-sources">${sources
          .map(
            (src) =>
              `<li>${escapeHtml(src.publisher || 'Publisher')}${
                src.link
                  ? ` · <a href="${escapeHtml(src.link)}" rel="noopener noreferrer" target="_blank">Original report</a>`
                  : ''
              }</li>`
          )
          .join('')}</ul></section>`
      );
    }
  if (story.background) {
      parts.push(`<p class="snews-intel-bg">${escapeHtml(story.background)}</p>`);
    }
    return parts.join('');
  }

  function editionMeta(edition) {
    const d = new Date(edition?.compiledAt || Date.now());
    const day = d.toLocaleDateString(undefined, { weekday: 'long' }).toUpperCase();
    const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    const slot = String(edition?.slot || 'morning');
    const slotLabel = slot.charAt(0).toUpperCase() + slot.slice(1);
    return `${day} · ${slotLabel} · ${time}`;
  }

  function regionSummary(profile) {
    return (profile?.regions || [])
      .map((id) => REGIONS.find((r) => r.id === id)?.label)
      .filter(Boolean)
      .join(' · ');
  }

  function chipGroup(title, field, options, selected, { briefingKey } = {}) {
    const items = options
      .map((opt) => {
        const checked = briefingKey
          ? Boolean(selected?.briefings?.[opt.id])
          : (selected || []).includes(opt.id);
        const inputAttr = briefingKey
          ? `data-briefing="${opt.id}"`
          : `value="${opt.id}"`;
        return `<label class="snews-pill ${checked ? 'is-on' : ''}">
          <input type="checkbox" ${inputAttr} ${checked ? 'checked' : ''} class="snews-pill-input"/>
          <span class="snews-pill-label">${escapeHtml(opt.label)}</span>
        </label>`;
      })
      .join('');
    return `
      <section class="snews-setup-card">
        <h3 class="snews-setup-card-title">${escapeHtml(title)}</h3>
        <div class="snews-pill-grid" data-news-field="${field}">${items}</div>
      </section>`;
  }

  function bindPillToggles(root) {
    root?.querySelectorAll('.snews-pill').forEach((label) => {
      const input = label.querySelector('input');
      input?.addEventListener('change', () => {
        label.classList.toggle('is-on', input.checked);
      });
    });
  }

  function renderSetup(host, profile, onDone) {
    const p = profile || defaultProfile();
    host.innerHTML = `
      <div class="snews-setup-shell">
        <div class="snews-setup-hero">
          <p class="snews-setup-eyebrow">Sarah News</p>
          <h2 class="snews-setup-heading">Your briefing, your world</h2>
          <p class="snews-setup-lead">Pick regions and topics. Sarah pulls from many media houses — SA, Zimbabwe, Africa, world, tech, sports, shorts — and writes everything in-app.</p>
        </div>
        ${chipGroup('Where should Sarah look?', 'regions', REGIONS, p.regions || [])}
        ${chipGroup('What interests you?', 'interests', INTERESTS, p.interests || [])}
        ${chipGroup('When should Sarah brief you?', 'briefings', BRIEFINGS, p, { briefingKey: true })}
        <section class="snews-setup-card snews-setup-card--toggle">
          <label class="snews-toggle-row">
            <input type="checkbox" id="snewsBreaking" ${p.breaking ? 'checked' : ''}/>
            <span><strong>Breaking news alerts</strong><small>Push when Sarah verifies a major developing story (max 3/day)</small></span>
          </label>
        </section>
        <button type="button" class="btn btn-primary snews-primary-cta" id="snewsSaveSetup">Save &amp; open briefing</button>
        ${isLive() ? '' : '<p class="snews-foot">Sign in to sync preferences across devices.</p>'}
      </div>`;
    bindPillToggles(host);

    host.querySelector('#snewsSaveSetup')?.addEventListener('click', async () => {
      const regions = [...host.querySelectorAll('[data-news-field="regions"] input:checked')].map((el) => el.value);
      const interests = [...host.querySelectorAll('[data-news-field="interests"] input:checked')].map((el) => el.value);
      const briefings = {};
      BRIEFINGS.forEach((b) => {
        briefings[b.id] = Boolean(host.querySelector(`[data-briefing="${b.id}"]`)?.checked);
      });
      const next = {
        regions,
        interests,
        briefings,
        breaking: Boolean(host.querySelector('#snewsBreaking')?.checked),
        language: 'en',
      };
      if (!regions.length) {
        global.showProtoToast?.('Pick at least one region');
        return;
      }
      saveLocalProfile(next);
      if (isLive()) {
        const saved = await global.SarahLive.saveSarahNewsProfile(next);
        if (saved.error) {
          global.showProtoToast?.(saved.error);
          return;
        }
      }
      onDone(next);
    });
  }

  function localArticleBody(story) {
    const summary = String(story.summary || story.headline || '').trim();
    return [
      `Here's what I'm seeing: ${summary}`,
      'Sarah is summarising verified reporting for you inside the app.',
    ].join('\n\n');
  }

  /** Instant reader copy from digest fields (no network). */
  function localArticleBodyFull(story) {
    const existing = String(story.articleBody || '').trim();
    if (existing.length >= 280) return existing;
    const summary = String(story.summary || story.description || '').trim();
    if (summary.length < 80) return localArticleBody(story);
    const sentences = summary
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!sentences.length) return localArticleBody(story);
    const paras = [`Here's what I'm seeing: ${sentences[0]}`];
    for (let i = 1; i < sentences.length; i += 3) {
      paras.push(sentences.slice(i, i + 3).join(' '));
    }
    paras.push(
      'This briefing is Sarah\'s summary of verified reporting. It is not legal or financial advice; use your judgment before you act on any of it.'
    );
    return paras.join('\n\n');
  }

  function articleParagraphs(story) {
    const raw = story.articleBody || localArticleBodyFull(story) || localArticleBody(story);
    return String(raw)
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
  }

  function pickLongerText(primary, secondary) {
    const a = String(primary || '').trim();
    const b = String(secondary || '').trim();
    if (b.length > a.length) return b;
    return a || b;
  }

  function mergeRemoteStory(local, remote) {
    const r = remote || {};
    const merged = { ...local, ...r, ...enrichStoryLocally(r) };
    merged.articleBody = pickLongerText(local?.articleBody, r.articleBody);
    merged.summary = pickLongerText(local?.summary, r.summary);
    if (!merged.imageUrl && local?.imageUrl) merged.imageUrl = local.imageUrl;
    return merged;
  }

  function bindStoryBannerImages(host) {
    host.querySelectorAll('.snews-story-banner-img').forEach((img) => {
      img.referrerPolicy = 'no-referrer';
      const fallback = img.getAttribute('data-fallback');
      let attempts = 0;
      img.addEventListener('error', () => {
        attempts += 1;
        if (attempts === 1 && fallback && img.src !== fallback) {
          img.src = fallback;
          return;
        }
        const wrap = img.closest('.snews-story-banner, .snews-article-hero');
        img.remove();
        wrap?.classList.add('snews-story-banner--placeholder');
      });
    });
  }

  function storyCard(s, { featured = false } = {}) {
    const meta = [s.region ? REGIONS.find((r) => r.id === s.region)?.label : null, s.publisher]
      .filter(Boolean)
      .join(' · ');
    const src = s.imageUrl || s.imageFallback || '';
    const fallback = escapeHtml(s.imageFallback || s.imageUrl || '');
    const banner = src
      ? `<div class="snews-story-banner${featured ? ' snews-story-banner--featured' : ''}"><img class="snews-story-banner-img" src="${escapeHtml(src)}" data-fallback="${fallback}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="640" height="360"/></div>`
      : `<div class="snews-story-banner snews-story-banner--placeholder${featured ? ' snews-story-banner--featured' : ''}" aria-hidden="true"></div>`;
    return `
      <article class="snews-story-card snews-story-card--banner${featured ? ' snews-story-card--featured' : ''}" data-news-story="${escapeHtml(s.storyId)}" role="button" tabindex="0">
        ${banner}
        <div class="snews-story-card-inner">
          <div class="snews-story-card-top">
            ${s.breaking ? '<span class="snews-badge snews-badge--breaking">Breaking</span>' : ''}
            ${storyStatusBadge(s)}
            ${meta ? `<span class="snews-story-meta">${escapeHtml(meta)}</span>` : ''}
          </div>
          <h4 class="snews-story-head">${escapeHtml(s.headline)}</h4>
          <p class="snews-story-sum">${escapeHtml(cardTeaser(s.summary))}</p>
          <span class="snews-story-more">Read in Sarah News →</span>
        </div>
      </article>`;
  }

  function bindStoryCards(host, storiesById) {
    host.querySelectorAll('[data-news-story]').forEach((card) => {
      const open = () => openStory(card.getAttribute('data-news-story'), storiesById);
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function bindAskButtons(host) {
    host.querySelectorAll('[data-news-ask]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-news-ask') || '';
        if (typeof global.deliverPersonalSarahMessage === 'function') {
          void global.deliverPersonalSarahMessage(q, { fromHomeCompose: false });
          global.setRoute?.('home');
        } else {
          global.showProtoToast?.('Sign in to chat with Personal Sarah');
        }
      });
    });
  }

  async function ensureFeedAds() {
    if (feedAds.length) return feedAds;
    if (global.SarahLive?.fetchSarahNewsAds) {
      const res = await global.SarahLive.fetchSarahNewsAds();
      feedAds = (res.ads || []).filter((a) => a.placement === 'feed' || a.placement === 'all');
    }
    return feedAds;
  }

  async function prefetchAds() {
    nextAdIdx = 0;
    await ensureFeedAds();
  }

  function loaderAdCandidates() {
    return feedAds.filter((a) => a.placement === 'loader' || a.placement === 'all');
  }

  function nextFeedAd() {
    if (!feedAds.length) return null;
    const ad = feedAds[nextAdIdx % feedAds.length];
    nextAdIdx += 1;
    return ad;
  }

  function adCardHtml(ad) {
    if (!ad) return '';
    const label = escapeHtml(ad.sponsorLabel || 'Sponsored');
    const click = ad.clickUrl ? escapeHtml(ad.clickUrl) : '#';
    const img = ad.imageUrl ? escapeHtml(ad.imageUrl) : '';
    if (ad.type === 'story') {
      const banner = img
        ? `<div class="snews-story-banner"><img class="snews-story-banner-img" src="${img}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="640" height="360"/></div>`
        : '<div class="snews-story-banner snews-story-banner--placeholder" aria-hidden="true"></div>';
      return `
        <a class="snews-story-card snews-story-card--banner snews-ad-feed-card snews-ad-feed-card--story" href="${click}" target="_blank" rel="noopener noreferrer sponsored">
          ${banner}
          <div class="snews-story-card-inner">
            <div class="snews-story-card-top">
              <span class="snews-badge snews-badge--sponsored">${label}</span>
            </div>
            <h4 class="snews-story-head">${escapeHtml(ad.title || 'Sponsored')}</h4>
            <p class="snews-story-sum">${escapeHtml(cardTeaser(ad.summary || ''))}</p>
            <span class="snews-story-more">Learn more →</span>
          </div>
        </a>`;
    }
    if (!img) return '';
    return `
      <a class="snews-story-card snews-story-card--banner snews-ad-feed-card snews-ad-feed-card--flyer" href="${click}" target="_blank" rel="noopener noreferrer sponsored" aria-label="${label}">
        <div class="snews-story-banner snews-story-banner--featured">
          <img class="snews-story-banner-img" src="${img}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="640" height="360"/>
        </div>
        <div class="snews-story-card-inner snews-ad-flyer-kicker">
          <span class="snews-badge snews-badge--sponsored">${label}</span>
        </div>
      </a>`;
  }

  function adSlotHtml() {
    const ad = nextFeedAd();
    return ad ? `<div class="snews-ad-slot">${adCardHtml(ad)}</div>` : '';
  }

  function storyTextBlob(s) {
    return [s.headline, s.summary, s.interest, s.region, s.publisher].filter(Boolean).join(' ').toLowerCase();
  }

  function collectStories(edition) {
    const storiesById = edition.storiesById || {};
    const seen = new Set();
    const all = [];
    const push = (s) => {
      const id = s?.storyId;
      if (!id || seen.has(id)) return;
      seen.add(id);
      all.push(s);
    };
    (edition.topStories || []).forEach(push);
    (edition.headlines || []).forEach(push);
    Object.values(storiesById).forEach(push);
    return all;
  }

  const FEED_SECTION_DEFS = [
    {
      id: 'entertainment',
      title: 'Entertainment',
      match: (s) => /entertainment|celebrity|music|film|tv\b|showbiz/.test(storyTextBlob(s)),
    },
    {
      id: 'sports',
      title: 'Sports',
      match: (s) => s.interest === 'sports' || /sport|rugby|soccer|cricket|football|nba|premier league/.test(storyTextBlob(s)),
    },
    {
      id: 'zim',
      title: 'Zimbabwe news',
      match: (s) => s.region === 'zw' || /zimbabwe|harare|bulawayo|zim\b/.test(storyTextBlob(s)),
    },
    {
      id: 'business',
      title: 'Business',
      match: (s) => s.interest === 'business' || /business|economy|market|finance|rand|jse/.test(storyTextBlob(s)),
    },
    {
      id: 'tech',
      title: 'Technology',
      match: (s) => s.interest === 'tech' || /tech|ai\b|startup|software/.test(storyTextBlob(s)),
    },
    { id: 'more', title: 'More headlines', match: () => true },
  ];

  function buildFeedSections(edition) {
    const pool = collectStories(edition);
    const used = new Set();
    const take = (predicate, limit) => {
      const out = [];
      for (const s of pool) {
        if (used.has(s.storyId)) continue;
        if (!predicate(s)) continue;
        used.add(s.storyId);
        out.push(s);
        if (out.length >= limit) break;
      }
      return out;
    };
    const sections = [];
    const mainHeadline = pool[0] || null;
    if (mainHeadline) used.add(mainHeadline.storyId);
    const mainRest = [];
    for (const s of pool) {
      if (used.has(s.storyId)) continue;
      used.add(s.storyId);
      mainRest.push(s);
      if (mainRest.length >= 3) break;
    }
    sections.push({ id: 'main', title: 'Main headline', headline: mainHeadline, stories: mainRest });
    for (const def of FEED_SECTION_DEFS) {
      const stories = take(def.match, 3);
      if (stories.length) sections.push({ id: def.id, title: def.title, stories });
    }
    return sections;
  }

  function renderFeedSection(section) {
    if (section.id === 'main') {
      const head = section.headline ? storyCard(section.headline, { featured: true }) : '';
      const cards = section.stories.map((s) => storyCard(s)).join('');
      const empty =
        !head && !cards
          ? '<p class="snews-empty">No headlines matched your filters right now. Try adding World or more interests.</p>'
          : '';
      return `
        <section class="snews-block" data-feed-section="main">
          <h3 class="snews-block-title">${escapeHtml(section.title)}</h3>
          <div class="snews-story-list snews-feed-list">${head}${adSlotHtml()}${cards}${empty}</div>
        </section>`;
    }
    return `
      <section class="snews-block" data-feed-section="${escapeHtml(section.id)}">
        <h3 class="snews-block-title">${escapeHtml(section.title)}</h3>
        <div class="snews-story-list snews-feed-list">${section.stories.map((s) => storyCard(s)).join('')}${adSlotHtml()}</div>
      </section>`;
  }

  function appendMoreFeedSections(host, edition, fromIndex) {
    const sections = host.__snewsFeedSections || buildFeedSections(edition);
    host.__snewsFeedSections = sections;
    const sentinel = host.querySelector('#snewsFeedSentinel');
    if (!sentinel) return;
    const batch = 2;
    const end = Math.min(fromIndex + batch, sections.length);
    let html = '';
    for (let i = fromIndex; i < end; i++) html += renderFeedSection(sections[i]);
    sentinel.insertAdjacentHTML('beforebegin', html);
    host.__snewsFeedRendered = end;
    bindStoryCards(host, edition.storiesById || {});
    bindStoryBannerImages(host);
    if (end >= sections.length) sentinel.remove();
  }

  function bindInfiniteFeed(host, edition) {
    if (infiniteObserver) {
      infiniteObserver.disconnect();
      infiniteObserver = null;
    }
    const sentinel = host.querySelector('#snewsFeedSentinel');
    if (!sentinel) return;
    const scroller = host.closest('.snews-body') || host;
    infiniteObserver = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        const start = host.__snewsFeedRendered || 0;
        appendMoreFeedSections(host, edition, start);
      },
      { root: scroller, rootMargin: '280px 0px' }
    );
    infiniteObserver.observe(sentinel);
  }

  function patchLoaderAd(host) {
    const loaderAd = loaderAdCandidates()[0];
    const img = host.querySelector('.snews-ad-card img');
    const link = host.querySelector('.snews-ad-card');
    if (!img) return;
    if (loaderAd?.imageUrl) {
      img.src = loaderAd.imageUrl;
      if (loaderAd.title) img.alt = loaderAd.title;
    }
    if (link && loaderAd?.clickUrl) {
      link.href = loaderAd.clickUrl;
      if (loaderAd.title) link.setAttribute('aria-label', loaderAd.title);
    }
  }

  function renderDigest(host, profile, edition) {
    stopNewsLoaderAnim();
    activeEdition = edition;
    activeProfile = profile;
    host.classList.remove('snews-host--article');
    const storiesById = edition.storiesById || {};
    const disclaimer =
      edition.disclaimer || 'Headlines from your selected media houses. Tap for the in-app article.';
    const pubs = Array.isArray(edition.publishers) ? edition.publishers.filter(Boolean).slice(0, 8) : [];
    const pubLine = pubs.length
      ? `<p class="snews-publishers">Today from ${escapeHtml(pubs.join(' · '))}${pubs.length < (edition.publishers?.length || 0) ? ' · …' : ''}</p>`
      : '';

    if (infiniteObserver) {
      infiniteObserver.disconnect();
      infiniteObserver = null;
    }
  nextAdIdx = 0;
  host.__snewsFeedSections = buildFeedSections(edition);
  host.__snewsFeedRendered = 0;

    host.innerHTML = `
      <header class="snews-hero-card">
        <p class="snews-greet">${escapeHtml(greetingForSlot(edition.slot))}!</p>
        <h2 class="snews-hero-title">Your Sarah News briefing</h2>
        <p class="snews-edition">${escapeHtml(editionMeta(edition))}</p>
        <p class="snews-regions">${escapeHtml(regionSummary(profile))}</p>
        <p class="snews-disclaimer">${escapeHtml(disclaimer)}</p>
        ${pubLine}
      </header>
      <div id="snewsFeedMount" class="snews-feed-mount"></div>
      <div id="snewsFeedSentinel" class="snews-feed-sentinel" aria-hidden="true"></div>
      <section class="snews-ask-card">
        <h3 class="snews-block-title">Ask Sarah about the news</h3>
        <div class="snews-quick">
          <button type="button" class="snews-quick-btn" data-news-ask="Explain the top headline in simple terms for South Africa">Explain the top story</button>
          <button type="button" class="snews-quick-btn" data-news-ask="Summarise Zimbabwe-related headlines today">More Zimbabwe news</button>
          <button type="button" class="snews-quick-btn" data-news-ask="Business and economy headlines today">Business headlines</button>
          <button type="button" class="snews-quick-btn" data-news-ask="What is trending in technology news?">What's trending?</button>
        </div>
      </section>
      <div class="snews-actions">
        <button type="button" class="btn btn-secondary" id="snewsRefreshEdition">Refresh briefing</button>
        <button type="button" class="btn btn-ghost" id="snewsEditSetup">Edit preferences</button>
      </div>`;

    appendMoreFeedSections(host, edition, 0);
    bindInfiniteFeed(host, edition);
    bindStoryCards(host, storiesById);
    bindStoryBannerImages(host);
    bindAskButtons(host);

    try {
      const pendingStory = sessionStorage.getItem(OPEN_STORY_KEY);
      if (pendingStory && storiesById[pendingStory]) {
        sessionStorage.removeItem(OPEN_STORY_KEY);
        void openStory(pendingStory, storiesById);
      }
    } catch {
      /* ignore */
    }

    host.querySelector('#snewsEditSetup')?.addEventListener('click', () => {
      renderSetup(host, profile, (next) => loadDigest(host, next));
    });
    host.querySelector('#snewsRefreshEdition')?.addEventListener('click', () => {
      loadDigest(host, profile, { refresh: true });
    });
  }

  function paintStoryArticle(host, story, map) {
    const hero = story.imageUrl
      ? `<div class="snews-article-hero"><img class="snews-story-banner-img" src="${escapeHtml(story.imageUrl)}" data-fallback="${escapeHtml(story.imageFallback || story.imageUrl || '')}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="640" height="360"/></div>`
      : '<div class="snews-article-hero snews-article-hero--placeholder" aria-hidden="true"></div>';
    const paras = articleParagraphs(story)
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join('');
    const foot =
      story.sourceNote ||
      (story.publisher ? `Story taken from ${story.publisher}.` : 'Story compiled by Sarah from verified publisher feeds.');

    host.innerHTML = `
      <article class="snews-article-page">
        <button type="button" class="snews-article-back" id="snewsArticleBack" aria-label="Back to briefing">← Back to briefing</button>
        ${hero}
        <div class="snews-article-main">
          <span class="snews-story-meta">${escapeHtml(story.publisher || 'News')}</span>
          <h1 class="snews-article-title">${escapeHtml(story.headline)}</h1>
          <p class="snews-article-byline">Written for you by Sarah</p>
          <div class="snews-article-body" data-snews-article-body>${paras}</div>
          <div class="snews-article-intel" data-snews-article-intel>${renderStoryIntelSections(story)}</div>
          <footer class="snews-article-foot">${escapeHtml(foot)}</footer>
          <section class="snews-opinion-card" aria-labelledby="snewsOpinionHeading">
            <h3 id="snewsOpinionHeading">Sarah's take</h3>
            <p class="snews-opinion-lead">Ask Sarah for her opinion on this story — she answers here, without sending you to another site.</p>
            <button type="button" class="btn btn-primary" id="snewsAskOpinion">Ask Sarah for her opinion</button>
            <div class="snews-opinion-reply hidden" id="snewsOpinionReply" role="status"></div>
          </section>
        </div>
      </article>`;

    bindStoryBannerImages(host);
    bindStoryCards(host, activeEdition?.storiesById || map);
  }

  async function openStory(storyId, storiesById) {
    const map = storiesById || activeEdition?.storiesById || {};
    let story = { ...map[storyId], ...enrichStoryLocally(map[storyId]) };
    if (!story?.headline) return;

    const host = document.getElementById('snewsHost');
    if (!host || !activeEdition) return;
    const scroller = host.closest('.snews-body') || host.parentElement || host;
    digestScrollTop = scroller.scrollTop || 0;
    host.classList.add('snews-host--article');
    scroller.scrollTop = 0;

    paintStoryArticle(host, story, map);

  if (global.SarahLive?.fetchSarahNewsStory) {
      const slot = activeEdition?.slot || '';
      void global.SarahLive.fetchSarahNewsStory(storyId, slot).then((remote) => {
        if (!remote?.story || !host.isConnected) return;
        const merged = mergeRemoteStory(story, remote.story);
        story = merged;
        const bodyEl = host.querySelector('[data-snews-article-body]');
        const intelEl = host.querySelector('[data-snews-article-intel]');
        if (bodyEl) {
          bodyEl.innerHTML = articleParagraphs(merged)
            .map((p) => `<p>${escapeHtml(p)}</p>`)
            .join('');
        }
        if (intelEl) intelEl.innerHTML = renderStoryIntelSections(merged);
        bindStoryCards(host, activeEdition?.storiesById || map);
      });
    }

    host.querySelector('#snewsArticleBack')?.addEventListener('click', () => {
      renderDigest(host, activeProfile, activeEdition);
      const scrollBack = host.closest('.snews-body') || host.parentElement || host;
      requestAnimationFrame(() => {
        scrollBack.scrollTop = digestScrollTop;
      });
    });

    host.querySelector('#snewsAskOpinion')?.addEventListener('click', async () => {
      const replyEl = host.querySelector('#snewsOpinionReply');
      const btn = host.querySelector('#snewsAskOpinion');
      if (!replyEl || !btn) return;
      if (!global.SarahLive?.sendPersonalMessage && !global.deliverPersonalSarahMessage) {
        global.showProtoToast?.('Sign in to ask Sarah');
        return;
      }
      btn.disabled = true;
      replyEl.classList.remove('hidden');
      replyEl.textContent = '';
      replyEl.classList.add('snews-opinion-loading');
      replyEl.textContent = 'Sarah is thinking…';
      const prompt = [
        'Give a clear, balanced personal opinion on this news story for a Sarah News reader.',
        'Stay factual, note uncertainty, and avoid telling them to open external websites.',
        `Headline: ${story.headline}`,
        `Publisher feed: ${story.publisher || 'unknown'}`,
        `Article: ${articleParagraphs(story).join(' ')}`,
      ].join('\n\n');
      try {
        let reply = '';
        if (global.SarahLive?.sendPersonalMessage) {
          const res = await global.SarahLive.sendPersonalMessage(prompt);
          if (res.error) {
            replyEl.textContent = res.error;
            btn.disabled = false;
            return;
          }
          reply = res.reply || '';
        } else {
          await global.deliverPersonalSarahMessage(prompt);
          reply = 'I added this to your My Sarah chat — open My Sarah to continue the thread.';
        }
        replyEl.classList.remove('snews-opinion-loading');
        replyEl.textContent = reply;
      } catch (err) {
        replyEl.classList.remove('snews-opinion-loading');
        replyEl.textContent = err?.message || 'Could not reach Sarah right now.';
        btn.disabled = false;
      }
    });
  }

  function bindStoryOverlayOnce() {
    /* legacy overlay unused — in-app article reader (SN-02) */
  }

  function stopNewsLoaderAnim() {
    if (newsLoaderTimer) {
      clearInterval(newsLoaderTimer);
      newsLoaderTimer = null;
    }
  }

  function paintNewsLoaderSteps(host, activeIndex) {
    const steps = host?.querySelectorAll?.('.snews-load-step');
    if (!steps?.length) return;
    steps.forEach((el, i) => {
      el.classList.toggle('is-active', i === activeIndex);
      el.classList.toggle('is-done', i < activeIndex);
    });
  }

  function startNewsLoaderAnim(host) {
    stopNewsLoaderAnim();
    newsLoaderStep = 0;
    paintNewsLoaderSteps(host, 0);
    newsLoaderTimer = setInterval(() => {
      newsLoaderStep = (newsLoaderStep + 1) % NEWS_LOADER_STEPS.length;
      paintNewsLoaderSteps(host, newsLoaderStep);
    }, 1600);
  }

  function newsLoaderHtml(title) {
  const steps = NEWS_LOADER_STEPS.map(
    (label, i) =>
      `<li class="snews-load-step ${i === 0 ? 'is-active' : ''}"><span class="snews-load-step-dot" aria-hidden="true"></span>${escapeHtml(label)}</li>`
  ).join('');
    return `
      <div class="snews-loading-wrap">
      <div class="snews-loading" role="status" aria-live="polite">
        <div class="snews-loading-card">
          <div class="snews-loading-visual" aria-hidden="true">
            <div class="snews-loading-ring"></div>
            <div class="snews-loading-ring snews-loading-ring--pulse"></div>
            <img class="snews-loading-avatar sarah-brand-img" src="assets/sarah-avatar.svg" alt="" width="40" height="40" />
          </div>
          <p class="snews-loading-title">${escapeHtml(title || 'Preparing Sarah News…')}</p>
          <p class="snews-loading-sub">Sarah reads trusted publisher feeds and builds your briefing.</p>
          <ol class="snews-load-steps" aria-label="Loading stages">${steps}</ol>
        </div>
      </div>
      <aside class="snews-ad-rail" aria-label="Sponsored">
        <p class="snews-ad-kicker">Sponsored</p>
        <a class="snews-ad-card" href="https://www.facebook.com" target="_blank" rel="noopener noreferrer sponsored">
          <img src="assets/ads/rostec-ohs-2027.jfif" alt="Rostec Technical FET College Rustenburg — Occupational Health and Safety NQF L5. 2027 registrations open." loading="lazy" decoding="async" />
        </a>
      </aside>
      </div>`;
  }

  function renderLoading(host, message) {
    stopNewsLoaderAnim();
    const title = message || 'Preparing Sarah News…';
    host.innerHTML = newsLoaderHtml(title);
    const wrap = host.querySelector('.snews-loading-wrap') || host;
    startNewsLoaderAnim(wrap);
    patchLoaderAd(host);
  }

  async function loadDigest(host, profile, opts = {}) {
    await prefetchAds();
    const refresh = Boolean(opts.refresh);
    const cached = !refresh ? loadEditionCache(profile) : null;
    if (cached && !opts.skipCachePaint) {
      renderDigest(host, profile, cached);
    } else if (!opts.silentUpdate) {
      renderLoading(host, cached ? 'Updating your briefing…' : 'Sarah is reading publisher feeds…');
    }
    if (isLive()) {
      const res = await global.SarahLive.fetchSarahNewsEdition(slotForNow(), { refresh });
      if (res.edition) {
        saveEditionCache(profile, res.edition);
        renderDigest(host, profile, res.edition);
        return;
      }
      if (res.error) {
        const needsSetup =
          res.code === 'NEWS_PROFILE_MISSING' ||
          /setup first/i.test(String(res.error || ''));
        if (needsSetup) {
          const synced = await syncProfileToCloud(profile);
          if (synced?.regions?.length) {
            const retry = await global.SarahLive.fetchSarahNewsEdition(slotForNow(), { refresh: true });
            if (retry.edition) {
              saveEditionCache(synced, retry.edition);
              renderDigest(host, synced, retry.edition);
              return;
            }
          }
          renderSetup(host, profile || defaultProfile(), (next) => loadDigest(host, next));
          global.showProtoToast?.('Set up Sarah News, then tap Save & open briefing.');
          return;
        }
        host.innerHTML = `<p class="snews-error">${escapeHtml(res.error)}</p><button type="button" class="btn btn-secondary" id="snewsRetry">Try again</button>`;
        host.querySelector('#snewsRetry')?.addEventListener('click', () => loadDigest(host, profile));
        return;
      }
    }
    renderDigest(host, profile, {
      slot: 'morning',
      compiledAt: new Date().toISOString(),
      disclaimer: 'Sign in for live headlines. Showing empty preview.',
      topStories: [],
      headlines: [],
      storiesById: {},
    });
  }

  async function renderNewsPanel() {
    const host = document.getElementById('snewsHost');
    if (!host) return;
    bindStoryOverlayOnce();
    void prefetchAds();
    const profile = await resolveProfile();
    if (!profile?.regions?.length) {
      renderLoading(host);
      renderSetup(host, profile, (next) => loadDigest(host, next));
      return;
    }
    const cached = loadEditionCache(profile);
    if (cached) {
      renderDigest(host, profile, cached);
      await loadDigest(host, profile, { skipCachePaint: true, silentUpdate: true });
      return;
    }
    renderLoading(host);
    await loadDigest(host, profile);
  }

  global.SarahNews = {
    renderNewsPanel,
    loadLocalProfile,
    saveLocalProfile,
    defaultProfile,
  };
})(window);