/**
 * SL-05 — Sarah Learning home, Learn, profile, progress (shell).
 */
import { mountSarahStudyHub, openSarahStudyWorkspace } from './sarah-study.mjs';

let view = 'hub';
let hooks = {};
let learnSessionId = null;
let learnChatSessionId = null;
let learnMessages = [];
let learnUi = null;

function esc(s) {
  return hooks.escapeHtml ? hooks.escapeHtml(s) : String(s || '');
}

function root() {
  return document.getElementById('slLearningRoot');
}

function profileFormHtml(profile = {}) {
  const subjects = ['Life Sciences', 'Mathematics', 'English', 'Physical Sciences', 'Geography'];
  const selected = new Set(Array.isArray(profile.subjects) ? profile.subjects : []);
  return `
    <header class="st-subhead">
      <button type="button" class="st-nav-back st-nav-back--compact" data-sl-back>
        <svg class="icon-svg icon-svg--xs st-nav-back-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>Back</span>
      </button>
      <h2>Learner profile</h2>
      <p class="st-lead">Sarah uses this to teach at the right level.</p>
    </header>
    <form class="st-form" id="slProfileForm">
      <label class="st-field"><span>Grade</span>
        <select name="gradeBand" required>
          ${[8, 9, 10, 11, 12].map((g) => `<option value="${g}" ${String(profile.gradeBand) === String(g) ? 'selected' : ''}>Grade ${g}</option>`).join('')}
        </select>
      </label>
      <label class="st-field"><span>Curriculum</span>
        <input name="curriculumLabel" readonly value="CAPS (South Africa)" />
      </label>
      <fieldset class="st-field">
        <legend>Subjects</legend>
        ${subjects.map((s) => `<label class="st-radio"><input type="checkbox" name="subject" value="${esc(s)}" ${selected.has(s) ? 'checked' : ''} /> ${esc(s)}</label>`).join('')}
      </fieldset>
      <button type="submit" class="st-submit-btn st-submit-btn--study">Save profile</button>
    </form>`;
}

function hubHtml(progress) {
  const continueSub = progress?.profile?.subjects?.[0];
  return `
    <header class="sl-hero">
      <p class="st-kicker">Sarah Learning</p>
      <h2 class="st-title">What would you like to learn today?</h2>
      <p class="st-lead">Your personal AI teacher — understand, practise, and master your work.</p>
      ${continueSub ? `<button type="button" class="sl-continue-chip" data-sl-continue>${esc(continueSub)}</button>` : ''}
    </header>
    <div class="sl-tile-grid">
      <button type="button" class="sl-tile" data-sl-view="learn"><span class="sl-tile-title">Talk to Sarah</span><span class="sl-tile-desc">Sarah Learn — tutor</span></button>
      <button type="button" class="sl-tile" data-sl-view="subjects"><span class="sl-tile-title">My Subjects</span><span class="sl-tile-desc">Grade &amp; subjects</span></button>
      <button type="button" class="sl-tile" data-sl-view="practice"><span class="sl-tile-title">Practice</span><span class="sl-tile-desc">Exercises</span></button>
      <button type="button" class="sl-tile" data-sl-view="progress"><span class="sl-tile-title">My Progress</span><span class="sl-tile-desc">Strengths &amp; gaps</span></button>
    </div>
    <section class="sl-study-strip">
      <h3 class="st-next-title">Sarah Study</h3>
      <p class="st-lead">Structured programmes — revision, research, exam prep.</p>
      <button type="button" class="st-create-btn st-create-btn--study" data-sl-view="study">Open study programmes</button>
    </section>
    ${needsProfile(progress?.profile) ? '<p class="st-footnote"><button type="button" class="ms-link-btn" data-sl-view="profile">Set up learner profile</button></p>' : ''}`;
}

function learnHtml() {
  const phase = learnUi?.phaseLabel ? `<span class="sl-phase-chip">${esc(learnUi.phaseLabel)}</span>` : '';
  const msgs = learnMessages
    .map(
      (m) =>
        `<article class="sl-learn-msg sl-learn-msg--${m.role === 'user' ? 'user' : 'sarah'}"><div class="sl-learn-bubble">${esc(m.content)}</div></article>`
    )
    .join('');
  const exercise = learnUi?.exercise
    ? `<div class="sl-exercise-card">
        <p>${esc(learnUi.exercise.promptMarkdown || 'Practice question')}</p>
        <textarea class="sl-exercise-input" id="slExerciseAnswer" rows="3" placeholder="Your attempt…"></textarea>
        <button type="button" class="st-submit-btn st-submit-btn--study" id="slSubmitAttempt">Submit answer</button>
      </div>`
    : '';
  return `
    <header class="sl-learn-head">
      <button type="button" class="st-nav-back st-nav-back--compact" data-sl-back>
        <svg class="icon-svg icon-svg--xs st-nav-back-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>Learning home</span>
      </button>
      <h2>Sarah Learn ${phase}</h2>
    </header>
    <input class="sl-learn-topic" id="slLearnTopic" placeholder="e.g. Teach me photosynthesis" />
    <button type="button" class="st-submit-btn st-submit-btn--study" id="slStartLearn">Start / ask</button>
    <div class="sl-learn-thread" id="slLearnThread">${msgs}</div>
    ${exercise}
    <form class="sl-learn-compose" id="slLearnForm">
      <input type="text" id="slLearnInput" placeholder="Ask Sarah…" autocomplete="off" />
      <button type="submit" class="personal-chat-send" aria-label="Send">Send</button>
    </form>`;
}

function progressHtml(data) {
  const strength = (data?.strengths || [])
    .map((r) => `<li>${esc(r.subject)} — ${esc(r.topic)} (${Math.round((r.score || 0) * 100)}%)</li>`)
    .join('');
  const weak = (data?.needsPractice || [])
    .map((r) => `<li>${esc(r.subject)} — ${esc(r.topic)}</li>`)
    .join('');
  return `
    <header class="st-subhead">
      <button type="button" class="st-nav-back st-nav-back--compact" data-sl-back><span>Back</span></button>
      <h2>My Progress</h2>
    </header>
    <section><h3>Strengths</h3><ul>${strength || '<li>Complete a practice session to see progress.</li>'}</ul></section>
    <section><h3>Needs practice</h3><ul>${weak || '<li>None flagged yet.</li>'}</ul></section>
    <p class="st-footnote">Only you and Sarah see this unless you choose to share summaries.</p>`;
}

function subjectsHtml(profile) {
  const subs = (profile?.subjects || []).map((s) => `<li>${esc(s)} <button type="button" class="ms-link-btn" data-sl-learn-subject="${esc(s)}">Learn</button></li>`).join('');
  return `
    <header class="st-subhead">
      <button type="button" class="st-nav-back st-nav-back--compact" data-sl-back><span>Back</span></button>
      <h2>My Subjects</h2>
      <button type="button" class="ms-link-btn" data-sl-view="profile">Edit profile</button>
    </header>
    <ul class="sl-subject-list">${subs || '<li>Set up your profile first.</li>'}</ul>`;
}

function practiceHtml(nodes) {
  const rows = (nodes || [])
    .map(
      (n) =>
        `<li class="sl-practice-row"><strong>${esc(n.title || n.topic)}</strong>
        <span class="sl-tile-desc">${esc(n.subject || '')}</span>
        <button type="button" class="ms-link-btn" data-sl-practice-topic="${esc(n.topic || n.title)}" data-sl-node="${esc(n.nodeId || '')}">Practice</button></li>`
    )
    .join('');
  return `
    <header class="st-subhead">
      <button type="button" class="st-nav-back st-nav-back--compact" data-sl-back><span>Back</span></button>
      <h2>Practice</h2>
      <p class="st-lead">CAPS-aligned topics (Grade 10 Life Sciences pilot).</p>
    </header>
    <ul class="sl-practice-list">${rows || '<li>No topics loaded — check your connection.</li>'}</ul>`;
}

function needsProfile(profile) {
  return !profile?.gradeBand || !Array.isArray(profile.subjects) || !profile.subjects.length;
}

async function paint() {
  const el = root();
  if (!el) return;
  let progress = null;
  try {
    progress = await hooks.fetchProgress?.();
  } catch {
    /* proto */
  }
  if (view === 'profile') {
    el.innerHTML = profileFormHtml(progress?.profile || {});
  }
  else if (view === 'learn') {
    if (needsProfile(progress?.profile)) {
      view = 'profile';
      el.innerHTML = profileFormHtml({});
      hooks.toast?.('Set your grade and subjects first.');
    } else {
      el.innerHTML = learnHtml();
    }
  } else if (view === 'progress') el.innerHTML = progressHtml(progress);
  else if (view === 'subjects') el.innerHTML = subjectsHtml(progress?.profile);
  else if (view === 'practice') {
    let nodes = [];
    try {
      const subject = progress?.profile?.subjects?.[0] || 'Life Sciences';
      const res = await hooks.searchEducationNodes?.(subject);
      nodes = res?.nodes || [];
    } catch {
      nodes = [];
    }
    el.innerHTML = practiceHtml(nodes);
  }
  else if (view === 'study') {
    el.classList.add('hidden');
    el.hidden = true;
    const sub = document.getElementById('slStudySubpanel');
    sub?.classList.remove('hidden');
    if (sub) sub.hidden = false;
    mountSarahStudyHub(hooks.studyOptions?.() || hooks, { preserveNavigation: true });
    return;
  } else {
    el.classList.remove('hidden');
    el.hidden = false;
    const sub = document.getElementById('slStudySubpanel');
    sub?.classList.add('hidden');
    if (sub) sub.hidden = true;
    el.innerHTML = hubHtml(progress);
  }
  bind(el);
}

function bind(el) {
  el.querySelectorAll('[data-sl-back]').forEach((b) =>
    b.addEventListener('click', () => {
      view = 'hub';
      paint();
    })
  );
  el.querySelector('[data-sl-continue]')?.addEventListener('click', () => { view = 'learn'; paint(); });
  el.querySelectorAll('[data-sl-view]').forEach((b) =>
    b.addEventListener('click', () => {
      view = b.getAttribute('data-sl-view') || 'hub';
      if (view === 'learn') learnMessages = [];
      if (view === 'subjects') {
        /* noop */
      }
      paint();
    })
  );
  el.querySelector('#slProfileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const subjects = [...e.target.querySelectorAll('input[name="subject"]:checked')].map((i) => i.value);
    await hooks.saveProfile?.({
      gradeBand: fd.get('gradeBand'),
      curriculumId: 'caps-za-2024',
      educationLevel: 'secondary',
      subjects,
    });
    hooks.toast?.('Profile saved.');
    view = 'hub';
    paint();
  });
  el.querySelector('#slStartLearn')?.addEventListener('click', () => void startLearn(el));
  el.querySelector('#slLearnForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    void sendLearn(el);
  });
  el.querySelector('#slSubmitAttempt')?.addEventListener('click', () => void submitAttempt(el));
  el.querySelectorAll('[data-sl-learn-subject]').forEach((btn) =>
    btn.addEventListener('click', () => {
      view = 'learn';
      paint().then(() => {
        const input = document.getElementById('slLearnTopic');
        if (input) input.value = `Teach me something in ${btn.getAttribute('data-sl-learn-subject')}`;
      });
    })
  );
  el.querySelectorAll('[data-sl-practice-topic]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const topic = btn.getAttribute('data-sl-practice-topic') || '';
      const nodeId = btn.getAttribute('data-sl-node') || '';
      view = 'learn';
      paint().then(() => {
        const rootEl = root();
        if (rootEl) void startLearnFromTopic(rootEl, topic, 'practice', nodeId);
      });
    })
  );
}

async function startLearnFromTopic(el, topic, startMode = 'guide', curriculumNodeId = '') {
  if (!hooks.createLearningSession) {
    hooks.toast?.('Sign in to use Sarah Learn.');
    return;
  }
  const res = await hooks.createLearningSession({
    topic,
    subject: 'Life Sciences',
    autonomy: 'guide',
    startMode: startMode === 'practice' ? 'practice' : undefined,
    curriculumNodeId: curriculumNodeId || undefined,
  });
  if (res?.error) {
    hooks.toast?.(res.error);
    return;
  }
  learnSessionId = res.learningSession?.learningSessionId || res.learningSessionId;
  learnChatSessionId = res.chatSessionId;
  learnUi = res.learningSession;
  learnMessages = [{ role: 'assistant', content: `Let's practise **${topic}**. Try the question when you're ready.` }];
  el.innerHTML = learnHtml();
  bind(el);
}

async function startLearn(el) {
  const topic = el.querySelector('#slLearnTopic')?.value?.trim() || 'General topic';
  if (!hooks.createLearningSession) {
    hooks.toast?.('Sign in to use Sarah Learn.');
    return;
  }
  const res = await hooks.createLearningSession({ topic, subject: 'Life Sciences', autonomy: 'guide' });
  if (res?.error) {
    hooks.toast?.(res.error);
    return;
  }
  learnSessionId = res.learningSession?.learningSessionId || res.learningSessionId;
  learnChatSessionId = res.chatSessionId;
  learnUi = res.learningSession;
  learnMessages = [{ role: 'assistant', content: `Let's learn about ${topic}. Tell me what you already know, or ask your first question.` }];
  el.innerHTML = learnHtml();
  bind(el);
}

async function sendLearn(el) {
  const input = el.querySelector('#slLearnInput');
  const text = input?.value?.trim();
  if (!text || !learnSessionId || !hooks.sendLearningMessage) return;
  input.value = '';
  learnMessages.push({ role: 'user', content: text });
  const res = await hooks.sendLearningMessage(learnSessionId, text);
  if (res?.reply) learnMessages.push({ role: 'assistant', content: res.reply });
  learnUi = res.learningUi || learnUi;
  el.innerHTML = learnHtml();
  bind(el);
  el.querySelector('#slLearnThread')?.scrollTo?.(0, 99999);
}

async function submitAttempt(el) {
  const answer = el.querySelector('#slExerciseAnswer')?.value?.trim();
  if (!answer || !hooks.submitLearningAttempt) return;
  const res = await hooks.submitLearningAttempt(learnSessionId, answer);
  const fb = res?.markResult?.feedback || res?.learningUi?.feedback || 'Thanks — keep going.';
  learnMessages.push({ role: 'assistant', content: fb });
  learnUi = { ...learnUi, ...res?.learningUi, phaseLabel: 'Checking your work' };
  el.innerHTML = learnHtml();
  bind(el);
}

export function mountSarahLearningHub(options = {}) {
  hooks = { ...hooks, ...options };
  view = 'hub';
  learnSessionId = null;
  learnMessages = [];
  void paint();
}

export function openSarahLearningView(nextView) {
  view = nextView || 'hub';
  void paint();
}

export { openSarahStudyWorkspace };