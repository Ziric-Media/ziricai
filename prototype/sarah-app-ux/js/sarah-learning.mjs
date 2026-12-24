/**
 * SL-05 — Sarah Learning: lessons home + persistent tutor chats.
 */

let hooks = {};
/** @type {'home' | 'lesson'} */
let learnView = 'home';
let learnSessionId = null;
let learnChatSessionId = null;
/** @type {object|null} */
let learnUi = null;
/** @type {string} */
let lessonTitle = '';
/** @type {Array<Record<string, unknown>>} */
let learnMessages = [];
/** @type {Array<Record<string, unknown>>} */
let lessonList = [];
let lessonListLoading = false;
let learnSending = false;
let composeBound = false;
/** @type {object|null} */
let learnerProfile = null;
/** @type {object|null} */
let marketEduOptions = null;

const WELCOME_ASSISTANT =
  "Hi — I'm Sarah, your tutor. Tell me what you're working on, or share your assignment. I'll teach at your level and check that you understand along the way.";

function esc(s) {
  return hooks.escapeHtml ? hooks.escapeHtml(s) : String(s || '');
}

function root() {
  return document.getElementById('slLearningRoot');
}

function setLearnRootMode(mode) {
  const el = root();
  if (!el) return;
  el.classList.toggle('sl-root--lesson', mode === 'lesson');
  el.classList.toggle('sl-root--home', mode === 'home');
}

function transcriptFromAttachments(attachments, pendingSnapshot) {
  for (const a of attachments || []) {
    const t = String(a?.transcript || '').trim();
    if (t) return t;
  }
  for (const item of pendingSnapshot || []) {
    const t = String(item?.clientTranscript || '').trim();
    if (t) return t;
  }
  return '';
}

function messageMarkup(m, index) {
  if (hooks.renderThreadTurn) {
    const turn = m.thinking
      ? { thinking: true }
      : m.role === 'user'
        ? { role: 'user', content: m.content || '', attachments: m.attachments || [] }
        : {
            role: 'assistant',
            markdown: m.markdown != null ? m.markdown : m.content || '',
            content: m.content,
            deliveryChoice: m.deliveryChoice,
            deliveryMode: m.deliveryMode,
            retryable: m.retryable,
          };
    return hooks.renderThreadTurn(turn, index);
  }
  return '';
}

function learnThreadHtml() {
  if (!learnMessages.length) {
    return '<p class="sl-tutor-empty">Type a question, attach your assignment, or record a voice note to start.</p>';
  }
  return learnMessages.map((m, i) => messageMarkup(m, i)).join('');
}

function phaseHtml() {
  return learnUi?.phaseLabel
    ? `<span class="sl-phase-chip" id="slLearnPhase">${esc(learnUi.phaseLabel)}</span>`
    : '';
}

function composeStackHtml() {
  return `
      <div class="sl-tutor-compose-stack ms-compose-stack" id="slTutorComposeStack">
        <div id="slTutorVoiceDraftBar" class="thread-voice-compose-bar hidden" aria-live="polite"></div>
        <form class="ms-compose thread-compose sl-tutor-compose" id="slTutorForm">
          <input type="file" id="slTutorFile" accept="image/*,.pdf,.doc,.docx,.txt,audio/*" hidden multiple />
          <button type="button" class="ms-compose-icon thread-compose-attach" id="slTutorAttach" aria-label="Attach document">
            <svg class="icon-svg icon-svg--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          </button>
          <div class="ms-compose-main thread-compose-main">
            <div class="thread-compose-pending-wrap hidden" id="slComposePending" aria-live="polite"></div>
            <textarea id="slTutorInput" rows="1" placeholder="Ask Sarah to teach you…" autocomplete="off"></textarea>
          </div>
          <button type="button" class="ms-compose-icon thread-compose-voice" id="slTutorVoice" aria-label="Record voice note">
            <svg class="icon-svg icon-svg--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1a3 3 0 00-3 3v6a3 3 0 006 0V4a3 3 0 00-3-3z"/><path d="M19 11a7 7 0 01-14 0"/><path d="M12 18v3"/></svg>
          </button>
          <button type="submit" class="ms-send-btn" aria-label="Send">
            <svg class="icon-svg icon-svg--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>
          </button>
        </form>
      </div>`;
}

function learnerProfileSetupHtml() {
  const opts = marketEduOptions?.options || marketEduOptions || null;
  if (!opts) {
    return `<section class="sl-learner-setup sl-learner-setup--loading"><p class="st-lead">Loading your learning profile…</p></section>`;
  }
  const level = learnerProfile?.educationLevel || 'secondary';
  const grade = learnerProfile?.gradeBand || '';
  const levelRows = (opts.levels || [])
    .map(
      (l) =>
        `<option value="${esc(l.id)}"${l.id === level ? ' selected' : ''}>${esc(l.label)}</option>`
    )
    .join('');
  const levelDef = (opts.levels || []).find((l) => l.id === level) || opts.levels?.[1] || opts.levels?.[0];
  const gradeBands = levelDef?.gradeBands || [];
  const gradeOpts = gradeBands
    .map((g) => `<option value="${esc(g)}"${g === grade ? ' selected' : ''}>${esc(g)}</option>`)
    .join('');
  const curriculum = learnerProfile?.curriculumLabel || opts.curriculumLabel || '';
  return `
    <section class="sl-learner-setup" id="slLearnerSetup">
      <h3 class="sl-learner-setup-title">Your level & curriculum</h3>
      <p class="st-lead">${esc(opts.marketName || '')} · ${esc(curriculum)}</p>
      <div class="sl-learner-setup-grid">
        <label class="st-field"><span>School level</span>
          <select id="slLearnerLevel">${levelRows}</select>
        </label>
        <label class="st-field"><span>Grade / year</span>
          <select id="slLearnerGrade">${gradeOpts || `<option value="">Select</option>`}</select>
        </label>
      </div>
      <button type="button" class="ms-link-btn" id="slLearnerProfileSave">Save learning profile</button>
    </section>`;
}

function lessonsHomeHtml() {
  const items = lessonListLoading
    ? '<p class="sl-lessons-status">Loading your lessons…</p>'
    : lessonList.length
      ? lessonList
          .map(
            (row) => `<li class="sl-lesson-card">
        <button type="button" class="sl-lesson-card-btn" data-sl-lesson-id="${esc(row.learningSessionId)}">
          <span class="sl-lesson-card-icon" aria-hidden="true">
            <svg class="icon-svg icon-svg--sm" viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 20.5v-15z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7h8M8 11h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          </span>
          <span class="sl-lesson-card-body">
            <span class="sl-lesson-card-title">${esc(row.lessonTitle || row.topic || 'Lesson')}</span>
            <span class="sl-lesson-card-meta">${esc(row.phaseLabel || row.subject || 'Learning')}${row.updatedAt ? ` · ${esc(hooks.formatLessonTime?.(row.updatedAt) || '')}` : ''}</span>
            ${row.lastPreview ? `<span class="sl-lesson-card-preview">${esc(row.lastPreview)}</span>` : ''}
          </span>
          <span class="sl-lesson-card-chevron" aria-hidden="true">›</span>
        </button>
      </li>`
          )
          .join('')
      : '<p class="sl-lessons-empty">No lessons yet. Start one below — Sarah saves each conversation so you can continue anytime.</p>';
  return `
    <div class="sl-lessons-home">
      ${learnerProfileSetupHtml()}
      <header class="sl-hero sl-hero--lessons">
        <h2 class="st-title">Your lessons</h2>
        <p class="st-lead">Each chat with Sarah is saved as a lesson. Pick one to continue, or start fresh.</p>
      </header>
      <button type="button" class="btn btn-primary sl-lessons-new" id="slStartNewLesson">Start a new lesson</button>
      <ul class="sl-lessons-list" role="list">${items}</ul>
    </div>`;
}

function lessonShellHtml() {
  const title = lessonTitle || learnUi?.lessonTitle || 'Lesson';
  return `
    <div class="sl-tutor-shell">
      <header class="sl-lesson-head">
        <button type="button" class="st-nav-back st-nav-back--compact" id="slBackToLessons">
          <span>Lessons</span>
        </button>
        <h2 class="sl-lesson-head-title">${esc(title)}</h2>
        ${phaseHtml()}
      </header>
      <div class="sl-tutor-scroll" id="slTutorScroll">
        <div class="sl-learn-thread sl-tutor-thread thread-thread" id="slLearnThread" role="log" aria-live="polite">${learnThreadHtml()}</div>
        <p class="st-footnote sl-tutor-foot">Sarah adapts to your level — from young learners to university — and stays patient until you’re confident.</p>
      </div>
      ${composeStackHtml()}
    </div>`;
}

function refreshGradeSelectForLevel() {
  const opts = marketEduOptions?.options || marketEduOptions;
  const levelSel = document.getElementById('slLearnerLevel');
  const gradeSel = document.getElementById('slLearnerGrade');
  if (!opts || !levelSel || !gradeSel) return;
  const levelDef = (opts.levels || []).find((l) => l.id === levelSel.value) || opts.levels?.[0];
  const bands = levelDef?.gradeBands || [];
  gradeSel.innerHTML = bands.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
}

function bindLessonsHome(el) {
  el.querySelector('#slLearnerLevel')?.addEventListener('change', refreshGradeSelectForLevel);
  el.querySelector('#slLearnerProfileSave')?.addEventListener('click', async () => {
    const level = document.getElementById('slLearnerLevel')?.value || 'secondary';
    const grade = document.getElementById('slLearnerGrade')?.value || '';
    const opts = marketEduOptions?.options || marketEduOptions;
    const res = await hooks.saveProfile?.({
      educationLevel: level,
      gradeBand: grade,
      curriculumId: opts?.defaultCurriculumId,
      curriculumLabel: opts?.curriculumLabel,
    });
    if (res?.error) hooks.toast?.(res.error);
    else {
      learnerProfile = res?.profile || learnerProfile;
      hooks.toast?.('Learning profile saved.');
    }
  });
  el.querySelector('#slStartNewLesson')?.addEventListener('click', () => void startNewLesson());
  el.querySelectorAll('[data-sl-lesson-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-sl-lesson-id');
      if (id) void openLesson(id);
    });
  });
}

function bindLearningThreadHandlers() {
  const log = document.getElementById('slLearnThread');
  if (!log) return;
  log.querySelectorAll('[data-psi-listen]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const raw = btn.getAttribute('data-psi-listen') || '';
      const text = decodeURIComponent(raw);
      btn.disabled = true;
      await hooks.openNarration?.(text);
      btn.disabled = false;
    });
  });
  log.querySelectorAll('[data-delivery-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pick = btn.getAttribute('data-delivery-pick');
      const idx = Number(btn.getAttribute('data-msg-index'));
      const msg = learnMessages[idx];
      if (!msg || !pick) return;
      msg.deliveryMode = pick;
      msg.deliveryChoice = false;
      if (pick === 'listen') {
        void hooks.openNarration?.(msg.markdown || msg.content || '');
      }
      syncLearnThread();
    });
  });
  hooks.bindVoiceNotePlayers?.(log);
}

function syncLearnThread() {
  const thread = document.getElementById('slLearnThread');
  if (!thread) return;
  thread.innerHTML = learnThreadHtml();
  bindLearningThreadHandlers();
  const scroll = document.getElementById('slTutorScroll');
  if (scroll) scroll.scrollTop = scroll.scrollHeight;
}

function syncPhaseChip() {
  const chip = document.getElementById('slLearnPhase');
  if (!chip) return;
  if (learnUi?.phaseLabel) {
    chip.textContent = learnUi.phaseLabel;
    chip.classList.remove('hidden');
    chip.removeAttribute('aria-hidden');
  }
}

function setComposeBusy(busy) {
  learnSending = busy;
  const form = document.getElementById('slTutorForm');
  form?.classList.toggle('is-sending', busy);
  form?.querySelectorAll('button, textarea').forEach((el) => {
    el.disabled = busy;
  });
}

function bindTutorOnce(el) {
  if (composeBound) {
    hooks.refreshComposePending?.();
    return;
  }
  composeBound = true;
  const fileInput = el.querySelector('#slTutorFile');
  el.querySelector('#slTutorAttach')?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', (e) => {
    hooks.addComposeFiles?.(e.target.files);
    if (fileInput) fileInput.value = '';
  });
  el.querySelector('#slTutorVoice')?.addEventListener('click', () => hooks.toggleVoiceRecording?.());
  el.querySelector('#slTutorForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    void sendTutor();
  });
  const ta = el.querySelector('#slTutorInput');
  ta?.addEventListener('input', () => {
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  });
  hooks.refreshComposePending?.();
}

function bindLessonShell(el) {
  el.querySelector('#slBackToLessons')?.addEventListener('click', () => {
    void openSarahLearningHome();
  });
  bindTutorOnce(el);
  bindLearningThreadHandlers();
}

async function loadLearnerProfileSetup() {
  const market = window.SarahLive?.getConsumerMarketCountryCode?.() || 'ZA';
  const [optRes, profRes] = await Promise.all([
    hooks.fetchEducationMarketOptions?.(market),
    hooks.fetchLearnerProfile?.(),
  ]);
  if (optRes?.options) marketEduOptions = optRes;
  else if (optRes?.data?.options) marketEduOptions = { options: optRes.data.options };
  else marketEduOptions = optRes?.error ? null : optRes;
  learnerProfile = profRes?.profile || profRes?.data?.profile || null;
}

async function loadLessonsList() {
  lessonListLoading = true;
  void loadLearnerProfileSetup().then(() => paintHomeShell());
  paintHomeShell();
  const res = await hooks.fetchLessons?.();
  lessonListLoading = false;
  if (res?.error) {
    hooks.toast?.(res.error);
    lessonList = [];
  } else {
    lessonList = res?.sessions || [];
  }
  paintHomeShell();
}

function paintHomeShell() {
  const el = root();
  if (!el) return;
  learnView = 'home';
  composeBound = false;
  setLearnRootMode('home');
  el.innerHTML = lessonsHomeHtml();
  bindLessonsHome(el);
}

function paintLessonShell() {
  const el = root();
  if (!el) return;
  learnView = 'lesson';
  composeBound = false;
  setLearnRootMode('lesson');
  el.innerHTML = lessonShellHtml();
  bindLessonShell(el);
  syncLearnThread();
  requestAnimationFrame(() => {
    document.getElementById('slTutorInput')?.focus({ preventScroll: true });
  });
}

async function loadLessonMessages(chatSessionId) {
  if (!chatSessionId) {
    learnMessages = [{ role: 'assistant', content: WELCOME_ASSISTANT, markdown: WELCOME_ASSISTANT }];
    return;
  }
  const res = await hooks.fetchChatSession?.(chatSessionId);
  const raw = res?.session?.messages;
  if (res?.error || !Array.isArray(raw) || !raw.length) {
    learnMessages = [{ role: 'assistant', content: WELCOME_ASSISTANT, markdown: WELCOME_ASSISTANT }];
    return;
  }
  learnMessages = hooks.mapSessionMessages?.(raw) || [];
  learnMessages = hooks.flagLatestAssistantVoice?.(learnMessages) || learnMessages;
}

async function openLesson(id) {
  const res = await hooks.fetchLesson?.(id);
  if (res?.error || !res?.session) {
    hooks.toast?.(res?.error || 'Could not open that lesson.');
    return;
  }
  const row = res.session;
  learnSessionId = row.learningSessionId;
  learnChatSessionId = row.chatSessionId;
  learnUi = row;
  lessonTitle = row.lessonTitle || row.topic || 'Lesson';
  learnView = 'lesson';
  paintLessonShell();
  await loadLessonMessages(learnChatSessionId);
  syncLearnThread();
  syncPhaseChip();
}

function startNewLesson() {
  learnSessionId = null;
  learnChatSessionId = null;
  learnUi = null;
  lessonTitle = 'New lesson';
  learnMessages = [];
  learnView = 'lesson';
  paintLessonShell();
}

async function ensureSession(topic) {
  if (learnSessionId) return true;
  if (!hooks.createLearningSession) {
    hooks.toast?.('Sign in to learn with Sarah.');
    return false;
  }
  const res = await hooks.createLearningSession({
    topic: topic.slice(0, 200),
    subject: 'General',
    autonomy: 'guide',
    lessonTitle: topic.slice(0, 80),
  });
  if (res?.error) {
    hooks.toast?.(res.error);
    return false;
  }
  learnSessionId = res.learningSession?.learningSessionId || res.learningSessionId;
  learnChatSessionId = res.chatSessionId || res.learningSession?.chatSessionId;
  learnUi = res.learningSession || null;
  lessonTitle = learnUi?.lessonTitle || topic.slice(0, 80) || 'Lesson';
  const titleEl = document.querySelector('.sl-lesson-head-title');
  if (titleEl) titleEl.textContent = lessonTitle;
  if (!learnMessages.length) {
    learnMessages = [{ role: 'assistant', content: WELCOME_ASSISTANT, markdown: WELCOME_ASSISTANT }];
    syncLearnThread();
  }
  return true;
}

async function sendTutor() {
  if (learnSending) return;
  const input = document.getElementById('slTutorInput');
  const draftText = input?.value?.trim() || '';
  const pendingSnapshot = hooks.snapshotComposePending?.() || [];
  if (!draftText && !pendingSnapshot.length) return;

  const topicSeed = draftText || transcriptFromAttachments([], pendingSnapshot) || 'Voice lesson';
  const ok = await ensureSession(topicSeed);
  if (!ok) return;

  if (input) {
    input.value = '';
    input.style.height = '';
  }
  hooks.clearComposePending?.();
  setComposeBusy(true);
  learnMessages.push({ thinking: true });
  syncLearnThread();

  try {
    const attachments = (await hooks.uploadComposePendingItems?.(pendingSnapshot)) || [];
    const voiceTr = transcriptFromAttachments(attachments, pendingSnapshot);
  const GENERIC = 'Please help me understand this.';
    let sendText = draftText;
    if (voiceTr && (!sendText || sendText === GENERIC)) {
      sendText = voiceTr;
    } else if (!sendText && attachments.length) {
      sendText = voiceTr || GENERIC;
    }
    if (!sendText?.trim() && !attachments.length) {
      learnMessages = learnMessages.filter((m) => !m.thinking);
      hooks.toast?.('Voice note could not be uploaded. Try again.');
      syncLearnThread();
      return;
    }
    if (!sendText?.trim() && attachments.length) {
      sendText = GENERIC;
    }

    const optimisticAttachments = hooks.optimisticUserAttachments?.(pendingSnapshot) || [];
    learnMessages = learnMessages.filter((m) => !m.thinking);
    const userDisplay = draftText || (voiceTr ? '' : sendText);
    learnMessages.push({
      role: 'user',
      content: userDisplay,
      attachments: optimisticAttachments,
    });
    learnMessages.push({ thinking: true });
    syncLearnThread();

    const res = await hooks.sendLearningMessage?.(learnSessionId, sendText, { attachments });
    learnMessages = learnMessages.filter((m) => !m.thinking);
    if (res?.error) {
      learnMessages.push({
        role: 'assistant',
        markdown: `**Could not reach Sarah** — ${res.error}`,
        content: res.error,
      });
    } else if (res?.reply) {
      learnMessages.push({ role: 'assistant', markdown: res.reply, content: res.reply });
      learnMessages = hooks.flagLatestAssistantVoice?.(learnMessages) || learnMessages;
    }
    learnUi = res?.learningUi || learnUi;
    if (learnUi?.lessonTitle) lessonTitle = learnUi.lessonTitle;
    syncPhaseChip();
    syncLearnThread();
    void reloadLessonMeta();
  } finally {
    setComposeBusy(false);
    hooks.refreshComposePending?.();
  }
}

async function reloadLessonMeta() {
  if (!learnSessionId) return;
  const res = await hooks.fetchLesson?.(learnSessionId);
  if (res?.session) {
    learnUi = res.session;
    lessonTitle = res.session.lessonTitle || lessonTitle;
    const titleEl = document.querySelector('.sl-lesson-head-title');
    if (titleEl) titleEl.textContent = lessonTitle;
    syncPhaseChip();
  }
}

export function updateSarahLearningHooks(options = {}) {
  hooks = { ...hooks, ...options };
}

export function mountSarahLearningHub(options = {}) {
  hooks = {
    formatAssistantMarkdown: globalThis.SARAH_THREAD_FORMAT?.formatAssistantMarkdown,
    ...options,
  };
}

export function openSarahLearningHome() {
  const el = root();
  if (!el) return;
  el.classList.remove('hidden');
  el.hidden = false;
  const sub = document.getElementById('slStudySubpanel');
  sub?.classList.add('hidden');
  if (sub) sub.hidden = true;
  hooks.clearComposePending?.();
  void loadLessonsList();
}

export function openSarahLearningView() {
  if (learnView === 'lesson' && learnSessionId) {
    paintLessonShell();
    return;
  }
  openSarahLearningHome();
}