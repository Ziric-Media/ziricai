/**
 * STU-01 … STU-03 — Sarah Study (learning workspace, separate from Sarah Work Tasks).
 * Reuses task workspace + server hooks; study assignments are domain: 'study'.
 */
import { bindTaskWorkspace, renderTaskWorkspace } from './sarah-task-workspace.mjs';

const STUDY_CATEGORIES = [
  {
    id: 'learning',
    title: 'Learning and understanding',
    desc: 'Explain topics, teach concepts, examples and guided practice',
    icon: 'book',
  },
  {
    id: 'coursework',
    title: 'Assignments and coursework',
    desc: 'Break work into stages, research, outlines and draft review',
    icon: 'doc',
  },
  {
    id: 'research',
    title: 'Research and postgraduate work',
    desc: 'Literature search, themes, methodology and thesis milestones',
    icon: 'search',
  },
  {
    id: 'exam',
    title: 'Examination preparation',
    desc: 'Revision programmes, practice questions, flashcards and mocks',
    icon: 'checklist',
  },
  {
    id: 'courses',
    title: 'Courses and independent learning',
    desc: 'Online courses, certifications and personal skill goals',
    icon: 'spark',
  },
];

const STUDY_TYPES = {
  learning: [
    { id: 'learn_topic', title: 'Learn a topic', desc: 'Sarah explains step by step' },
    { id: 'guided_examples', title: 'Work through examples', desc: 'Practice with guided solutions' },
    { id: 'concept_map', title: 'Understand difficult concepts', desc: 'Break down and connect ideas' },
  ],
  coursework: [
    { id: 'assignment_breakdown', title: 'Assignment plan', desc: 'Stages, deadlines and deliverables' },
    { id: 'research_support', title: 'Research for coursework', desc: 'Sources aligned to brief' },
    { id: 'draft_review', title: 'Review a draft', desc: 'Check against requirements you supply' },
  ],
  research: [
    { id: 'lit_search', title: 'Literature search', desc: 'Credible academic sources' },
    { id: 'postgrad_plan', title: 'Postgraduate research plan', desc: 'Question, scope and milestones' },
    { id: 'reference_list', title: 'Reference organisation', desc: 'Styles and source notes' },
  ],
  exam: [
    { id: 'revision_programme', title: 'Revision programme', desc: 'Schedules and topic summaries' },
    { id: 'practice_test', title: 'Practice questions', desc: 'Quizzes and mock tests' },
    { id: 'flashcards', title: 'Flashcards and recap', desc: 'Quick recall materials' },
  ],
  courses: [
    { id: 'online_course', title: 'Online course tracker', desc: 'Modules, deadlines and notes' },
    { id: 'certification', title: 'Certification prep', desc: 'Professional qualification path' },
    { id: 'skill_goal', title: 'Personal learning goal', desc: 'Skills you want to build' },
  ],
};

const AUTONOMY_OPTIONS = [
  { id: 'guide', label: 'Guide me', desc: 'Sarah teaches step by step' },
  { id: 'prepare', label: 'Prepare for me', desc: 'Notes and materials for you to review' },
  { id: 'manage', label: 'Manage my learning', desc: 'Plan, track and report progress' },
];

let view = 'hub';
let tab = 'all';
let categoryId = null;
let taskTypeId = null;
let workspaceTaskId = null;
let hooks = {};
let cachedReminders = [];
let remindersFetchedAt = 0;
let remindersInflight = null;
const REMINDER_CACHE_MS = 60_000;

function esc(s) {
  return hooks.escapeHtml ? hooks.escapeHtml(s) : String(s || '');
}

function invalidateReminderCache() {
  remindersFetchedAt = 0;
}

function isStudyTask(t) {
  return t?.domain === 'study' || t?.meta?.sarahStudy === true;
}

function loadProtoStudy() {
  try {
    const raw = localStorage.getItem('sarah.st.tasks.proto.v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((t) => isStudyTask(t)) : [];
  } catch {
    return [];
  }
}

async function ensureReminders() {
  if (cachedReminders.length && Date.now() - remindersFetchedAt < REMINDER_CACHE_MS) return cachedReminders;
  if (remindersInflight) return remindersInflight;
  if (!hooks.fetchReminders && !hooks.fetchTasks) {
    return [];
  }
  remindersInflight = Promise.resolve(hooks.fetchTasks?.() || hooks.fetchReminders?.())
    .then((res) => {
      const list = Array.isArray(res?.tasks) ? res.tasks : Array.isArray(res?.reminders) ? res.reminders : Array.isArray(res) ? res : [];
      const studyOnly = list.filter(isStudyTask);
      cachedReminders = studyOnly;
      remindersFetchedAt = Date.now();
      return studyOnly;
    })
    .catch(() => [])
    .finally(() => {
      remindersInflight = null;
    });
  return remindersInflight;
}

function allStudyTasks(reminders = cachedReminders) {
  const proto = loadProtoStudy().filter((t) => !t.hiddenInList);
  const visible = (list) => list.filter((t) => t.status !== 'cancelled' && isStudyTask(t));
  if (hooks.fetchTasks && reminders.length) {
    const serverIds = new Set(reminders.map((t) => t.id));
    const localOnly = proto.filter((t) => !serverIds.has(t.id));
    return visible([...reminders, ...localOnly]);
  }
  return visible([...proto, ...reminders]);
}

function studyWorkType(task) {
  return task?.meta?.studyWorkType || task?.studyWorkType || task?.categoryId || 'learning';
}

function filterStudyTab(tasks, which) {
  const now = Date.now();
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const endToday = new Date(startToday);
  endToday.setDate(endToday.getDate() + 1);
  const isActive = (t) => t.status !== 'cancelled' && t.status !== 'completed';
  if (which === 'today') {
    return tasks.filter((t) => {
      const ms = Date.parse(t.dueAt);
      return isActive(t) && Number.isFinite(ms) && ms >= startToday.getTime() && ms < endToday.getTime();
    });
  }
  if (which === 'in_progress') {
    return tasks.filter(
      (t) => isActive(t) && (t.status === 'open' || t.status === 'active') && t.status !== 'waiting'
    );
  }
  if (which === 'awaiting') {
    return tasks.filter(
      (t) =>
        t.status === 'waiting' ||
        t.lifecycleState === 'awaiting_approval' ||
        t.lifecycleState === 'awaiting_review' ||
        t.lifecycleState === 'awaiting_input'
    );
  }
  if (which === 'completed') return tasks.filter((t) => t.status === 'completed');
  if (which === 'learning') return tasks.filter((t) => studyWorkType(t) === 'learning');
  if (which === 'coursework') return tasks.filter((t) => studyWorkType(t) === 'coursework');
  if (which === 'research') return tasks.filter((t) => studyWorkType(t) === 'research');
  if (which === 'exam') return tasks.filter((t) => studyWorkType(t) === 'exam');
  if (which === 'courses') return tasks.filter((t) => studyWorkType(t) === 'courses');
  return tasks;
}

function buildStudyStats(tasks) {
  return {
    today: filterStudyTab(tasks, 'today').length,
    inProgress: filterStudyTab(tasks, 'in_progress').length,
    done: filterStudyTab(tasks, 'completed').length,
    awaiting: filterStudyTab(tasks, 'awaiting').length,
  };
}

function formatWhen(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function taskStatusLabel(status) {
  const map = {
    open: 'Open',
    active: 'In progress',
    waiting: 'Awaiting input',
    completed: 'Completed',
    scheduled: 'Scheduled',
    cancelled: 'Cancelled',
  };
  return map[status] || status || 'Open';
}

function studyTypeLabel(task) {
  const id = studyWorkType(task);
  const cat = STUDY_CATEGORIES.find((c) => c.id === id);
  return cat?.title || 'Study assignment';
}

function renderStudyTeamBanner() {
  return `<section class="st-team-banner st-team-banner--study" aria-label="Assign Sarah your learning work">
    <img class="st-team-banner-avatar sarah-brand-img" src="assets/sarah-avatar.svg" alt="" width="40" height="40" />
    <div class="st-team-banner-text">
      <p class="st-team-banner-title">Assign learning work to Sarah</p>
      <p class="st-team-banner-lead">Each assignment gets its own plan, milestones and conversation — not a one-off chat you might lose.</p>
    </div>
  </section>`;
}

function renderStudyCards(tasks) {
  if (!tasks.length) {
    return `<li class="st-study-empty"><p>No assignments in this view yet. Tap <strong>Create study assignment</strong> to begin.</p></li>`;
  }
  return tasks
    .map(
      (t) => `<li><button type="button" class="st-study-card" data-study-task="${esc(t.id)}">
        <div class="st-study-card-top">
          <span class="st-study-card-title">${esc(t.title)}</span>
          <span class="st-task-card-status st-task-card-status--${esc(t.status)}">${esc(taskStatusLabel(t.status))}</span>
        </div>
        <p class="st-study-card-meta">${esc(studyTypeLabel(t))}${t.meta?.level ? ` · ${esc(t.meta.level)}` : ''}</p>
        <p class="st-study-card-note">${esc(t.progressNote || t.meta?.progressNote || t.notes?.slice?.(0, 120) || 'Open to see Sarah’s plan and reply in the assignment thread.')}</p>
      </button></li>`
    )
    .join('');
}

function renderStudyHub(reminders) {
  const tasks = allStudyTasks(reminders);
  const stats = buildStudyStats(tasks);
  const list = filterStudyTab(tasks, tab);
  const tabs = [
    ['all', 'All'],
    ['learning', 'Learning'],
    ['coursework', 'Coursework'],
    ['research', 'Research'],
    ['exam', 'Exam prep'],
    ['courses', 'Courses'],
    ['completed', 'Completed'],
  ];
  return `
    <header class="st-hero st-hero--study">
      <p class="st-kicker">Sarah Study</p>
      <h2 class="st-title">Learn it. Research it. Prepare for it. Master it.</h2>
      <p class="st-lead">Assign Sarah your learning and research work. She’ll help you plan, prepare, track progress and deliver.</p>
      <button type="button" class="st-create-btn st-create-btn--study" id="stStudyCreateBtn">
        <svg class="icon-svg icon-svg--sm" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
        Create study assignment
      </button>
    </header>
    <section class="st-stats st-stats--study" aria-label="Study overview">
      <article class="st-stat st-stat--purple"><span class="st-stat-val">${stats.today}</span><span class="st-stat-label">Today</span></article>
      <article class="st-stat st-stat--pink"><span class="st-stat-val">${stats.inProgress}</span><span class="st-stat-label">In progress</span></article>
      <article class="st-stat st-stat--green"><span class="st-stat-val">${stats.done}</span><span class="st-stat-label">Completed</span></article>
      <article class="st-stat st-stat--amber"><span class="st-stat-val">${stats.awaiting}</span><span class="st-stat-label">Awaiting input</span></article>
    </section>
    ${renderStudyTeamBanner()}
    <header class="st-section-head"><h3 class="st-next-title">Sarah’s current assignments</h3></header>
    <nav class="st-tabs" role="tablist">${tabs
      .map(
        ([id, label]) =>
          `<button type="button" class="st-tab${tab === id ? ' is-active' : ''}" role="tab" data-study-tab="${id}" aria-selected="${tab === id}">${label}</button>`
      )
      .join('')}</nav>
    <section class="st-list-wrap"><ul class="st-task-list st-study-list">${renderStudyCards(list)}</ul></section>
    <p class="st-footnote">Assessed work stays yours — Sarah supports understanding, research and preparation. You approve consequential steps.</p>
  `;
}

function renderStudyCategories() {
  return `
    <header class="st-subhead">
      <button type="button" class="st-nav-back st-nav-back--compact" data-study-back>
        <svg class="icon-svg icon-svg--xs st-nav-back-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>Back</span>
      </button>
      <h2>What kind of learning work?</h2>
      <p class="st-lead">Pick a work type — Sarah opens the right assignment flow.</p>
    </header>
    <div class="st-cat-grid">${STUDY_CATEGORIES.map(
      (c) => `<article class="st-cat-card st-cat-card--study">
        <span class="st-cat-title">${esc(c.title)}</span>
        <span class="st-cat-desc">${esc(c.desc)}</span>
        <button type="button" class="st-cat-select" data-study-category="${c.id}">Select</button>
      </article>`
    ).join('')}</div>
    <p class="st-proto-note"><button type="button" class="ms-link-btn" data-study-quick>Quick assignment instead</button> — describe it in your own words.</p>
  `;
}

function renderStudyTypePicker() {
  const types = STUDY_TYPES[categoryId] || [];
  const cat = STUDY_CATEGORIES.find((c) => c.id === categoryId);
  return `
    <header class="st-subhead">
      <button type="button" class="st-nav-back st-nav-back--compact" data-study-back>
        <svg class="icon-svg icon-svg--xs st-nav-back-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>Back</span>
      </button>
      <h2>${esc(cat?.title || 'Assignment type')}</h2>
      <p class="st-lead">Choose the option closest to what you need.</p>
    </header>
    <div class="st-cat-grid">${types
      .map(
        (t) => `<article class="st-cat-card st-cat-card--study">
        <span class="st-cat-title">${esc(t.title)}</span>
        <span class="st-cat-desc">${esc(t.desc)}</span>
        <button type="button" class="st-cat-select" data-study-type="${esc(t.id)}">Select</button>
      </article>`
      )
      .join('')}</div>`;
}

function renderAutonomyField() {
  return `<fieldset class="st-field st-autonomy-field">
    <legend>How should Sarah help?</legend>
    ${AUTONOMY_OPTIONS.map(
      (o) => `<label class="st-radio"><input type="radio" name="autonomy" value="${esc(o.id)}" ${o.id === 'prepare' ? 'checked' : ''} /> <strong>${esc(o.label)}</strong> — ${esc(o.desc)}</label>`
    ).join('')}
  </fieldset>`;
}

function renderStudyForm() {
  const cat = STUDY_CATEGORIES.find((c) => c.id === categoryId);
  const types = STUDY_TYPES[categoryId] || [];
  const type = types.find((t) => t.id === taskTypeId);
  const heading = type?.title || cat?.title || 'Study assignment';
  return `
    <header class="st-subhead">
      <button type="button" class="st-nav-back st-nav-back--compact" data-study-back>
        <svg class="icon-svg icon-svg--xs st-nav-back-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>Back</span>
      </button>
      <h2>${esc(heading)}</h2>
      <p class="st-lead">Tell Sarah what you need — she’ll ask only for missing details that matter.</p>
    </header>
    <form class="st-form" id="stStudyAssignForm">
      <label class="st-field"><span>Assignment title</span><input name="title" required placeholder="e.g. Prepare for Biology examination" /></label>
      <label class="st-field"><span>Subject</span><input name="subject" placeholder="e.g. Life Sciences" /></label>
      <label class="st-field"><span>Learning level</span><input name="level" placeholder="e.g. Grade 10, Undergraduate, Postgraduate" /></label>
      <label class="st-field"><span>Topic or focus</span><input name="topic" placeholder="e.g. Human respiratory system" /></label>
      <label class="st-field"><span>Deadline</span><input name="deadline" type="date" /></label>
      <label class="st-field"><span>Desired outcome</span><textarea name="outcome" rows="2" placeholder="Notes, quizzes, literature review outline, etc."></textarea></label>
      <label class="st-field"><span>Instructions or materials</span><textarea name="notes" rows="3" placeholder="Paste brief, rubric or what you already have"></textarea></label>
      ${renderAutonomyField()}
      <button type="submit" class="st-submit-btn st-submit-btn--study">Assign to Sarah</button>
    </form>`;
}

function renderQuickStudyForm() {
  return `
    <header class="st-subhead">
      <button type="button" class="st-nav-back st-nav-back--compact" data-study-back>
        <svg class="icon-svg icon-svg--xs st-nav-back-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>Back</span>
      </button>
      <h2>Quick study assignment</h2>
      <p class="st-lead">Describe the responsibility in your own words. Sarah extracts subject, outcome and deadline where she can.</p>
    </header>
    <form class="st-form" id="stStudyQuickForm">
      <label class="st-field"><span>What should Sarah manage?</span><textarea name="brief" rows="5" required placeholder="e.g. I am researching AI adoption among small businesses in South Africa. Help me organise sources and a literature review outline."></textarea></label>
      <label class="st-field"><span>Deadline (optional)</span><input name="deadline" type="date" /></label>
      ${renderAutonomyField()}
      <button type="submit" class="st-submit-btn st-submit-btn--study">Assign to Sarah</button>
    </form>`;
}

function studyRoot() {
  return document.getElementById('stStudyRoot');
}

async function persistStudyCreate(task) {
  const payload = {
    ...task,
    domain: 'study',
    assignToSarah: task.assignToSarah !== false,
    meta: {
      ...(task.meta || {}),
      sarahStudy: true,
      studyWorkType: task.studyWorkType || categoryId || 'learning',
      autonomy: task.meta?.autonomy || task.autonomy || 'prepare',
    },
  };
  if (hooks.createTask) {
    const res = await hooks.createTask(payload);
    if (res?.error) {
      hooks.toast?.(res.error || 'Could not save study assignment.');
      return null;
    }
    invalidateReminderCache();
    return res.task || res;
  }
  try {
    const raw = localStorage.getItem('sarah.st.tasks.proto.v1');
    const list = raw ? JSON.parse(raw) : [];
    const rows = Array.isArray(list) ? list : [];
    const id = `stu-${Date.now()}`;
    const row = {
      ...payload,
      id,
      status: 'open',
      progress: 0,
      createdAt: new Date().toISOString(),
    };
    rows.unshift(row);
    localStorage.setItem('sarah.st.tasks.proto.v1', JSON.stringify(rows));
    return row;
  } catch {
    hooks.toast?.('Could not save locally.');
    return null;
  }
}

function goToWorkspace(taskId) {
  workspaceTaskId = taskId;
  view = 'workspace';
  paint();
}

function bind(root, reminders) {
  root.querySelector('#stStudyCreateBtn')?.addEventListener('click', () => {
    view = 'categories';
    paint();
  });
  root.querySelector('[data-study-quick]')?.addEventListener('click', () => {
    categoryId = null;
    taskTypeId = null;
    view = 'quick';
    paint();
  });
  root.querySelectorAll('[data-study-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tab = btn.getAttribute('data-study-tab') || 'all';
      cachedReminders = reminders;
      if (view === 'hub') {
        const tasks = allStudyTasks(reminders);
        const list = filterStudyTab(tasks, tab);
        const listEl = root.querySelector('.st-study-list');
        if (listEl) listEl.innerHTML = renderStudyCards(list);
        root.querySelectorAll('[data-study-task]').forEach((b) => {
          b.addEventListener('click', () => goToWorkspace(b.getAttribute('data-study-task')));
        });
        root.querySelectorAll('[data-study-tab]').forEach((b) => {
          const on = b.getAttribute('data-study-tab') === tab;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
      } else paint();
    });
  });
  root.querySelectorAll('[data-study-task]').forEach((btn) => {
    btn.addEventListener('click', () => goToWorkspace(btn.getAttribute('data-study-task')));
  });
  root.querySelectorAll('[data-study-back]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (view === 'workspace') {
        view = 'hub';
        workspaceTaskId = null;
      } else if (view === 'form' || view === 'quick') {
        view = categoryId ? 'types' : 'categories';
        if (view === 'categories') taskTypeId = null;
      } else if (view === 'types') {
        view = 'categories';
        taskTypeId = null;
      } else if (view === 'categories') {
        view = 'hub';
        categoryId = null;
      } else view = 'hub';
      paint();
    });
  });
  root.querySelectorAll('[data-study-category]').forEach((btn) => {
    btn.addEventListener('click', () => {
      categoryId = btn.getAttribute('data-study-category');
      taskTypeId = null;
      view = 'types';
      paint();
    });
  });
  root.querySelectorAll('[data-study-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      taskTypeId = btn.getAttribute('data-study-type');
      view = 'form';
      paint();
    });
  });
  root.querySelector('#stStudyAssignForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const deadline = fd.get('deadline');
    const title = String(fd.get('title') || '').trim();
    if (!title) {
      hooks.toast?.('Enter a title.');
      return;
    }
    const saved = await persistStudyCreate({
      title,
      dueAt: deadline ? new Date(`${deadline}T09:00:00`).toISOString() : null,
      status: 'open',
      categoryId,
      taskType: taskTypeId,
      studyWorkType: categoryId,
      notes: [
        fd.get('subject') && `Subject: ${fd.get('subject')}`,
        fd.get('level') && `Level: ${fd.get('level')}`,
        fd.get('topic') && `Topic: ${fd.get('topic')}`,
        fd.get('outcome') && `Outcome: ${fd.get('outcome')}`,
        fd.get('notes') && String(fd.get('notes')),
      ]
        .filter(Boolean)
        .join('. '),
      meta: {
        autonomy: fd.get('autonomy') || 'prepare',
        level: fd.get('level'),
        subject: fd.get('subject'),
        topic: fd.get('topic'),
      },
    });
    if (!saved) return;
    hooks.toast?.('Study assignment assigned to Sarah.');
    view = 'hub';
    categoryId = null;
    taskTypeId = null;
    invalidateReminderCache();
    paint();
  });
  root.querySelector('#stStudyQuickForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const brief = String(fd.get('brief') || '').trim();
    if (!brief) return;
    const deadline = fd.get('deadline');
    const title = brief.length > 72 ? `${brief.slice(0, 69)}…` : brief;
    const saved = await persistStudyCreate({
      title,
      dueAt: deadline ? new Date(`${deadline}T09:00:00`).toISOString() : null,
      status: 'open',
      studyWorkType: 'research',
      categoryId: 'learning',
      taskType: 'quick',
      notes: brief,
      meta: { autonomy: fd.get('autonomy') || 'prepare', quick: true },
    });
    if (!saved) return;
    hooks.toast?.('Study assignment assigned to Sarah.');
    view = 'hub';
    invalidateReminderCache();
    paint();
  });
}

async function paintWorkspace(root) {
  if (!workspaceTaskId) {
    view = 'hub';
    paint();
    return;
  }
  root.innerHTML = `<p class="st-loading">Loading assignment…</p>`;
  const res = hooks.fetchTaskWorkspace
    ? await hooks.fetchTaskWorkspace(workspaceTaskId)
    : { error: 'Sign in to open this assignment.' };
  if (res?.error || !res?.task) {
    root.innerHTML = `<header class="st-subhead"><button type="button" class="st-nav-back st-nav-back--compact" data-study-back><svg class="icon-svg icon-svg--xs st-nav-back-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Back</span></button><p>${esc(res?.error || 'Assignment not found')}</p></header>`;
    root.querySelector('[data-study-back]')?.addEventListener('click', () => {
      view = 'hub';
      workspaceTaskId = null;
      paint();
    });
    return;
  }
  root.innerHTML = renderTaskWorkspace(res.task, res.session, esc, { networkMatch: res.networkMatch });
  bindTaskWorkspace(root, {
    esc,
    hooks: {
      ...hooks,
      workspaceTaskId,
      workspaceTask: res.task,
      sendTaskMessage: async (message) => hooks.sendTaskMessage?.(workspaceTaskId, message),
      saveTaskTemplate: (id) => hooks.saveTaskTemplate?.(id),
      updateTask: (id, patch) => hooks.updateTask?.(id, patch),
    },
    networkMatch: res.networkMatch,
    onBack: () => {
      view = 'hub';
      workspaceTaskId = null;
      paint();
    },
  });
}

function paintSync() {
  const root = studyRoot();
  if (!root) return null;
  if (view === 'categories') root.innerHTML = renderStudyCategories();
  else if (view === 'types') root.innerHTML = renderStudyTypePicker();
  else if (view === 'form') root.innerHTML = renderStudyForm();
  else if (view === 'quick') root.innerHTML = renderQuickStudyForm();
  else root.innerHTML = renderStudyHub(cachedReminders);
  if (view !== 'workspace') bind(root, cachedReminders);
  return root;
}

function paint() {
  if (view === 'workspace') {
    const root = studyRoot();
    if (root) void paintWorkspace(root);
    return;
  }
  const root = paintSync();
  if (!root || view !== 'hub') return;
  void ensureReminders()
    .then((reminders) => {
      cachedReminders = reminders;
      if (view !== 'hub' || !root.isConnected) return;
      root.innerHTML = renderStudyHub(reminders);
      bind(root, reminders);
    })
    .catch(() => {
      /* proto-only */
    });
}

function applyHooks(options = {}) {
  hooks = { ...hooks, ...options };
}

export function openSarahStudyWorkspace(taskId) {
  const id = String(taskId || '').trim();
  if (!id) return;
  workspaceTaskId = id;
  view = 'workspace';
  paint();
}

export function mountSarahStudyHub(options = {}, { preserveNavigation = false } = {}) {
  applyHooks(options);
  if (!preserveNavigation) {
    view = 'hub';
    tab = 'all';
    categoryId = null;
    taskTypeId = null;
    workspaceTaskId = null;
  }
  paint();
}

export function refreshSarahStudyHub({ forceReminders = false } = {}) {
  if (forceReminders) invalidateReminderCache();
  paint();
}