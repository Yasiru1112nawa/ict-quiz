import { Storage, localDateKey, daysAgoKey, escapeHTML, downloadJSON } from './storage.js';
import { createDefaultProfiles, createProfile, createProfileData, getLevelInfo, syncProfileFromData } from './profiles.js';
import { XP_RULES, BADGES, addXP, touchActivity, checkAchievements } from './gamification.js';
import { chapterProgress, computeWeakTopics, examReadiness } from './progress.js';
import { createTranslator } from './i18n.js';
import { shuffle, seededShuffle, createPracticeSession, prepareQuestions, answerCurrent, summarizeSession, filterQuestionBank } from './quiz.js';
import { createExamSession, summarizeExam } from './exam.js';
import { welcomeHTML, sidebarHTML, topbarHTML, mobileNavHTML } from './shell.js';
import { renderMainView } from './views.js';
import { esc, icon } from './ui.js';

const appEl = {
  welcome: document.getElementById('welcome-view'), shell: document.getElementById('app-shell'),
  sidebar: document.getElementById('sidebar'), backdrop: document.getElementById('sidebar-backdrop'),
  topbar: document.getElementById('topbar'), view: document.getElementById('view'), mobileNav: document.getElementById('mobile-nav'),
  modal: document.getElementById('modal-root'), toast: document.getElementById('toast-root')
};

let profiles = [], chapters = [], questions = [], lessons = [], flashcards = [], structured = [];
let builtin = {}, custom = {}, deletedQuestionIds = [];
let activeProfile = null, d = null, t = createTranslator('si'), audioCtx = null;
const state = {
  inApp: false, welcomeLang: 'si', currentLesson: 'chapter_01', lessonMode: null,
  chapterSearch: '', chapterFilter: 'all', quizMode: 'quick', session: null, lastResult: null, lastQuizConfig: null, lastExamResult: null,
  flashChapter: 'all', flashFilter: 'all', flashIndex: 0, flashFlipped: false, flashShuffleSeed: 'initial', flashReviewedCount: 0, flashMarkedIds: new Set(), flashCountedSession: false,
  pastFilters: { year: 'original', chapterId: 'all', difficulty: 'mixed', status: 'all', type: 'mcq' }, revealedSQ: {},
  mistakeSearch: '', mistakeChapter: 'all', mistakeFilter: 'active', mistakeSort: 'repeated',
  analyticsRange: '7', leaderboardFilter: 'weekly', settingsTab: 'general', adminType: 'questions',
  adminSearch: '', adminChapter: 'all', adminDiff: 'mixed', editQuestion: null, editChapter: null, editFlashcard: null,
  confirmCallback: null, searchTimer: null, lastFocused: null, lastRenderedHash: ''
};

async function fetchJSON(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path} load failed (${res.status})`);
  return res.json();
}
function mapOverrides(list, overrides) {
  const map = new Map(list.map(x => [x.id, x]));
  overrides.forEach(x => map.set(x.id, x));
  return Array.from(map.values());
}
function reloadBank() {
  chapters = mapOverrides(builtin.chapters, custom.chapters).sort((a, b) => Number(a.number) - Number(b.number));
  questions = mapOverrides(builtin.questions.filter(q => !deletedQuestionIds.includes(q.id)), custom.questions);
  flashcards = mapOverrides(builtin.flashcards, custom.flashcards);
  lessons = [...custom.lessons.slice().reverse(), ...builtin.lessons.filter(bl => !custom.lessons.some(cl => cl.chapterId === bl.chapterId && cl.id === bl.id))];
}
function ensureProfileData(profile) {
  const base = createProfileData(profile.mode), saved = Storage.getData(profile.id);
  const merged = saved ? { ...base, ...saved,
    settings: { ...base.settings, ...(saved.settings || {}), mode: saved.settings?.mode || profile.mode },
    stats: { ...base.stats, ...(saved.stats || {}), byChapter: saved.stats?.byChapter || {}, byTopic: saved.stats?.byTopic || {} },
    daily: { ...base.daily, ...(saved.daily || {}) }, dailyHistory: saved.dailyHistory || {},
    chapterProgress: saved.chapterProgress || {}, flashcards: saved.flashcards || {}, achievements: saved.achievements || {}, mistakes: saved.mistakes || {}, activity: saved.activity || {}, structured: saved.structured || {}, rewards: saved.rewards || []
  } : base;
  if (saved && !saved.dailyHistory && saved.daily?.completed) merged.dailyHistory[saved.daily.date] = true;
  syncProfileFromData(profile, merged);
  Storage.saveData(profile.id, merged); Storage.saveProfiles(profiles);
  return merged;
}
function applyAppearance() {
  const settings = d?.settings || { theme: 'dark', animations: true, language: state.welcomeLang };
  document.body.classList.toggle('light', settings.theme === 'light');
  document.body.classList.toggle('animations-off', settings.animations === false);
  document.documentElement.lang = settings.language === 'en' ? 'en' : 'si';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'light' ? '#F3F5FB' : '#0B1020');
  t = createTranslator(settings.language || 'si');
}
function renderWelcome() {
  state.inApp = false; appEl.shell.classList.add('hidden'); appEl.welcome.classList.remove('hidden');
  closeSidebar();
  const allData = Object.fromEntries(profiles.map(p => [p.id, ensureProfileData(p)]));
  const lang = state.welcomeLang || 'si';
  document.documentElement.lang = lang;
  appEl.welcome.innerHTML = welcomeHTML(profiles, allData, lang);
}
function showApp() {
  state.inApp = true; appEl.welcome.classList.add('hidden'); appEl.shell.classList.remove('hidden');
  applyAppearance();
}
function routeInfo() {
  const raw = location.hash.replace(/^#\/?/, '');
  const parts = raw ? raw.split('/') : ['dashboard'];
  const known = ['dashboard', 'chapters', 'lesson', 'quiz', 'quiz-result', 'daily', 'exam', 'exam-result', 'flashcards', 'mistakes', 'weak', 'analytics', 'achievements', 'leaderboard', 'settings', 'revision', 'tools'];
  const route = known.includes(parts[0]) ? parts[0] : 'dashboard';
  return { route, param: parts[1] ? decodeURIComponent(parts[1]) : null };
}
function go(path) {
  const target = `#/${path}`;
  if (location.hash === target) renderRoute(); else location.hash = target;
}
function getFlashDeck() {
  let list = flashcards.filter(f => (state.flashChapter === 'all' || f.chapterId === state.flashChapter) && (state.flashFilter !== 'review' || d.flashcards[f.id] === 'review'));
  return seededShuffle(list, state.flashShuffleSeed);
}
function mistakesPool() {
  return Object.values(d.mistakes).filter(m => !m.mastered).map(m => questions.find(q => q.id === m.questionId || q.id === m.id)).filter(Boolean);
}
function getMistakeItems() {
  return Object.values(d.mistakes).map(m => ({ m, q: questions.find(q => q.id === (m.questionId || m.id)) })).filter(x => x.q);
}
function weakPool() {
  const rankings = computeWeakTopics(chapters, d).filter(x => x.level === 'weak' || x.level === 'developing');
  const preferred = rankings.flatMap(w => questions.filter(q => q.chapterId === w.chapter.id));
  const ids = new Set(preferred.map(q => q.id));
  const fallback = questions.filter(q => !ids.has(q.id));
  return preferred.length >= 10 ? preferred : [...preferred, ...fallback];
}
function getPastPool(pf) { return filterQuestionBank(questions, pf, d); }
function makeContext() {
  return {
    profile: activeProfile, d, chapters, questions, lessons, flashcards, structured, state, t, custom,
    mistakesPool, weakPool, getMistakeItems, getFlashDeck, getPastPool,
    readiness: examReadiness(chapters, d), allProfiles: profiles,
    getAllProfileData: (id) => ensureProfileData(profiles.find(p => p.id === id))
  };
}
function renderRoute() {
  if (!state.inApp || !activeProfile || !d) { renderWelcome(); return; }
  const { route, param } = routeInfo();
  if (route === 'lesson' && param && chapters.some(c => c.id === param)) {
    state.currentLesson = param; d.lastLesson = param;
    const cp = d.chapterProgress[param] || {}; cp.lastVisited = true; d.chapterProgress[param] = cp; Storage.saveData(activeProfile.id, d);
  }
  applyAppearance(); closeSidebar();
  appEl.sidebar.innerHTML = sidebarHTML(activeProfile, d, route, t);
  appEl.topbar.innerHTML = topbarHTML(activeProfile, d, route, t, Boolean(d.activeExam));
  appEl.mobileNav.innerHTML = mobileNavHTML(route, t);
  appEl.view.innerHTML = renderMainView(route, makeContext());
  if (state.lastRenderedHash !== location.hash) { state.lastRenderedHash = location.hash; const topReset = () => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, 0); document.documentElement.style.scrollBehavior = ''; }; topReset(); requestAnimationFrame(topReset); setTimeout(topReset, 40); }
}
function persistActive() { if (activeProfile && d) { syncProfileFromData(activeProfile, d); Storage.saveData(activeProfile.id, d); Storage.saveProfiles(profiles); } }
function toast(message, type = 'info', duration = 3900) {
  const el = document.createElement('div'); el.className = `toast ${type}`; el.setAttribute('role', 'status');
  el.innerHTML = `<span class="grow">${esc(message)}</span>`; appEl.toast.appendChild(el);
  while (appEl.toast.children.length > 4) appEl.toast.firstElementChild?.remove();
  setTimeout(() => el.remove(), duration);
}
function playTone(correct = true) {
  if (!d?.settings.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(correct ? 660 : 240, audioCtx.currentTime); osc.frequency.exponentialRampToValueAtTime(correct ? 880 : 160, audioCtx.currentTime + .12);
    gain.gain.setValueAtTime(.045, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + .16);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime + .17);
  } catch {}
}
function processAchievements(oldLevel = null) {
  const unlocked = checkAchievements(d);
  if (oldLevel !== null && getLevelInfo(d.xp).level > oldLevel) toast(`නව මට්ටමක් විවෘතයි! Level ${getLevelInfo(d.xp).level} · ${getLevelInfo(d.xp).nameSi}`, 'success', 5000);
  unlocked.forEach(b => toast(`කීර්ති ලාංඡනය විවෘතයි: ${b.nameSi}`, 'success', 5200));
}

function selectProfile(id, target = 'dashboard') {
  const profile = profiles.find(p => p.id === id);
  if (!profile) { toast('Profile එක හඳුනාගත නොහැක. නැවත තෝරන්න.', 'error'); renderWelcome(); return; }
  activeProfile = profile; d = ensureProfileData(profile); Storage.setActiveProfileId(profile.id);
  state.session = Storage.getSession(profile.id); if (state.session && state.session.finished) state.session = null;
  state.lastResult = d.quizHistory[0] || null; state.lastExamResult = d.examHistory[0] || null;
  state.lessonMode = null; state.flashReviewedCount = 0; state.flashMarkedIds = new Set(); state.flashCountedSession = false;
  showApp(); go(target);
}
function switchProfile(skipConfirm = false) {
  const perform = () => {
    persistActive(); Storage.clearSession(activeProfile?.id); Storage.setActiveProfileId(null);
    state.session = null; activeProfile = null; d = null; closeModal(); location.hash = ''; renderWelcome();
  };
  if (!skipConfirm && d?.activeExam) confirmAction('විභාගය අතරම Profile මාරු කරන්නද?', 'විභාග timer එක ඔබේ profile එකේ දිගටම ගණනය වේ. නැවත එම profile එකට පැමිණ Exam Mode හරහා resume කළ හැක.', 'මාරු වන්න', perform);
  else perform();
}

function openModal(inner, small = false) {
  state.lastFocused = document.activeElement;
  appEl.modal.innerHTML = `<div class="modal-backdrop" data-backdrop="true"><div class="modal ${small ? 'modal-sm' : ''}" role="dialog" aria-modal="true">${inner}</div></div>`;
  document.body.style.overflow = 'hidden';
  setTimeout(() => appEl.modal.querySelector('input:not([type="hidden"]), button, select')?.focus(), 30);
}
function closeModal() {
  appEl.modal.innerHTML = ''; document.body.style.overflow = ''; state.confirmCallback = null;
  if (state.lastFocused && document.contains(state.lastFocused)) state.lastFocused.focus();
}
function confirmAction(title, message, label, callback, danger = false) {
  state.confirmCallback = callback;
  openModal(`<div class="modal-head"><div><h2>${esc(title)}</h2><p class="muted small">${esc(message)}</p></div><button class="icon-btn" data-action="close-modal" aria-label="Close">${icon('x')}</button></div><div class="row" style="justify-content:flex-end;margin-top:22px"><button class="btn btn-secondary" data-action="cancel-modal">අවලංගු කරන්න</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm-modal">${esc(label)}</button></div>`, true);
}
function avatarPicker(selected) {
  return `<div class="avatar-grid">${[1, 2, 3, 4].map(n => `<label class="avatar-option ${selected === `avatar_${n}` ? 'selected' : ''}"><input type="radio" name="avatar" value="avatar_${n}" ${selected === `avatar_${n}` ? 'checked' : ''} style="width:24px;height:24px;min-height:24px"> ${n}</label>`).join('')}</div>`;
}
function openProfileModal(profile = null) {
  const edit = Boolean(profile), name = profile?.name || '', avatar = profile?.avatar || 'avatar_1', mode = profile?.mode || '2027';
  openModal(`<div class="modal-head"><div><h2>${edit ? 'Student Profile සංස්කරණය' : 'නව සිසු Profile එකක් සාදන්න'}</h2><p class="muted small">මෙම profile එකේ XP, mistakes, history සහ settings වෙනම රැකේ.</p></div><button class="icon-btn" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
  <form data-form="profile-modal"><input type="hidden" name="id" value="${esc(profile?.id || '')}"><div class="field"><label class="field-label" for="pm-name">Display name</label><input id="pm-name" name="name" value="${esc(name)}" maxlength="50" placeholder="උදා: Nimesh Perera" required></div>
  <div class="field" style="margin-top:14px"><span class="field-label">Avatar</span>${avatarPicker(avatar)}</div>
  <div class="field" style="margin-top:12px"><label class="field-label" for="pm-mode">Learning Mode</label><select id="pm-mode" name="mode"><option value="second_shy" ${mode === 'second_shy' ? 'selected' : ''}>A/L ICT Second Shy · Revision & Exam Focus</option><option value="2027" ${mode === '2027' ? 'selected' : ''}>A/L ICT 2027 · ඉගෙනීම මූලිකයේ සිට</option></select></div>
  <button class="btn btn-primary btn-lg btn-block" style="margin-top:22px" type="submit">${edit ? 'වෙනස්කම් සුරකින්න' : 'Profile සාදා ඇතුළු වන්න'}</button></form>`);
}

function recordAttemptOnly(d, isCorrect, chapterId, topic, amount = 0) {
  d.stats.attempts++; if (isCorrect) d.stats.correct++; else d.stats.incorrect++;
  const cs = d.stats.byChapter[chapterId] || { a: 0, c: 0 }; cs.a++; if (isCorrect) cs.c++; d.stats.byChapter[chapterId] = cs;
  const ts = d.stats.byTopic[topic] || { a: 0, c: 0 }; ts.a++; if (isCorrect) ts.c++; d.stats.byTopic[topic] = ts;
  const key = localDateKey(); d.activity[key] = d.activity[key] || { xp: 0, answered: 0 }; d.activity[key].answered++;
  const oldLevel = getLevelInfo(d.xp).level;
  d.xp += amount; d.activity[key].xp += amount;
  return oldLevel;
}
function startQuiz(opts) {
  if (!activeProfile || !d) return;
  let pool = opts.pool || questions, config = { ...opts, pool };
  if (opts.mode === 'weak') pool = weakPool();
  if (opts.mode === 'mistakes') pool = questions;
  const ids = opts.ids || (opts.mode === 'mistakes' ? mistakesPool().map(q => q.id) : null);
  if ((opts.mode === 'mistakes' || opts.ids) && !ids.length) { toast('Review කිරීමට ප්‍රශ්න නැත.', 'warning'); return; }
  const s = createPracticeSession({ pool, mode: opts.mode, chapterId: opts.chapterId || 'all', difficulty: opts.difficulty || 'mixed', count: opts.count || 10, timed: Boolean(opts.timed), test: Boolean(opts.test), ids, dailyDate: opts.dailyDate || null });
  if (!s.questions.length) { toast('මෙම filter සඳහා ප්‍රමාණවත් ප්‍රශ්න නැත. වෙනත් filter එකක් උත්සාහ කරන්න.', 'warning'); return; }
  state.session = s; state.lastQuizConfig = config;
  Storage.saveSession(activeProfile.id, s); closeModal(); state.lastRenderedHash = ''; go('quiz');
}
function startDaily() {
  const today = localDateKey();
  const chosen = seededShuffle(questions, `daily-${today}`).slice(0, 5), ids = chosen.map(q => q.id);
  const s = createPracticeSession({ pool: questions, mode: 'daily', count: 5, ids, dailyDate: today });
  s.questions = prepareQuestions(chosen);
  state.session = s; state.lastQuizConfig = { mode: 'daily' };
  Storage.saveSession(activeProfile.id, s); state.lastRenderedHash = ''; go('quiz');
}
function submitCurrentPracticeAnswer(index) {
  const s = state.session; if (!s || s.answers[s.current] !== undefined || s.finished) return;
  const res = answerCurrent(s, Number(index)); if (!res) return;
  const { q, selected, correct } = res, optLabel = q.options[selected];
  const oldLevel = recordAttemptOnly(d, correct, q.chapterId, q.topic, correct ? XP_RULES.correct : 0);
  let masteredReward = false;
  if (correct) {
    if (s.mode === 'mistakes' && d.mistakes[q.id] && !d.mistakes[q.id].mastered) {
      d.mistakes[q.id].mastered = true; d.mistakes[q.id].masteredAt = new Date().toISOString();
      if (!d.mistakes[q.id].masteryRewarded) { d.mistakes[q.id].masteryRewarded = true; d.stats.masteredCount++; d.xp += XP_RULES.master; d.activity[localDateKey()].xp += XP_RULES.master; s.xpEarned += XP_RULES.master; masteredReward = true; }
    }
  } else {
    const existing = d.mistakes[q.id] || { questionId: q.id, id: q.id, incorrectAttempts: 0, mastered: false };
    existing.questionId = q.id; existing.id = q.id; existing.chapterId = q.chapterId; existing.topic = q.topic;
    existing.selectedAnswer = selected; existing.selectedAnswerLabel = optLabel; existing.lastAttemptAt = new Date().toISOString();
    existing.incorrectAttempts = (existing.incorrectAttempts || 0) + 1; existing.mastered = false; existing.explanation = q.explanation;
    d.mistakes[q.id] = existing;
  }
  Storage.saveSession(activeProfile.id, s); persistActive(); processAchievements(oldLevel);
  if (masteredReward) toast('පෙර වරද Mastered විය! +5 XP', 'success');
  playTone(correct); renderRoute();
}
function nextPractice(direction = 1) {
  const s = state.session; if (!s) return;
  if (direction === -1) { s.current = Math.max(0, s.current - 1); Storage.saveSession(activeProfile.id, s); renderRoute(); return; }
  if (s.answers[s.current] === undefined) { toast('කලින් පිළිතුරක් තෝරන්න.', 'warning'); return; }
  if (s.current < s.questions.length - 1 && s.lives !== 0) { s.current++; Storage.saveSession(activeProfile.id, s); renderRoute(); }
  else finishPractice('manual');
}
function finishPractice(reason = 'manual') {
  const s = state.session; if (!s || s.finished) return;
  s.finished = true;
  const sum = summarizeSession(s), answeredCount = Object.keys(s.answers).length, isComplete = answeredCount === sum.total;
  const oldLevel = getLevelInfo(d.xp).level;
  let bonus = 0;
  const rewardKey = `quiz:${s.id}`;
  if (!d.rewards.includes(rewardKey) && (isComplete || s.mode === 'survival')) { bonus += XP_RULES.quiz; d.rewards.push(rewardKey); }
  const today = localDateKey(), wasDailyDone = d.daily.date === today && d.daily.completed;
  if (s.mode === 'daily' && !wasDailyDone && !d.dailyHistory[today]) { bonus += XP_RULES.daily; d.daily = { date: today, completed: true }; d.dailyHistory[today] = true; }
  if (bonus > 0) addXP(d, bonus);
  if (isComplete || s.mode === 'survival') touchActivity(d, 0, 0);

  if (s.chapterId && s.chapterId !== 'all' && isComplete) {
    const cp = d.chapterProgress[s.chapterId] || {};
    if (s.test) cp.testCompleted = true; else cp.quizCompleted = true;
    cp.bestScore = Math.max(cp.bestScore || 0, sum.percent); cp.needsRevision = sum.percent < 60;
    const nowDone = chapterProgress(d, s.chapterId).percent === 100;
    if (nowDone && !cp.completed && !d.rewards.includes(`chapter:${s.chapterId}`)) { cp.completed = true; d.rewards.push(`chapter:${s.chapterId}`); bonus += XP_RULES.chapter; addXP(d, XP_RULES.chapter); }
    d.chapterProgress[s.chapterId] = cp;
  }
  const review = s.questions.map((q, i) => { const a = s.answers[i]; return { question: q.question, topic: q.topic, correct: Boolean(a?.correct), selectedLabel: a !== undefined ? q.options[a.selected] : '', correctLabel: q.options[q.correctAnswer], explanation: q.explanation }; });
  const record = { id: s.id, date: new Date().toISOString(), mode: s.mode, modeLabel: s.test ? 'Chapter Test' : (modesLabel(s.mode)), chapterId: s.chapterId, total: sum.total, correct: sum.correct, incorrect: sum.incorrect, unanswered: sum.unanswered, percent: sum.percent, answeredCount, completed: isComplete, xpEarned: s.xpEarned, xpAwarded: s.xpEarned + bonus, questionIds: s.questions.map(q => q.id), review };
  d.quizHistory.unshift(record); if (d.quizHistory.length > 300) d.quizHistory.length = 300;
  Storage.clearSession(activeProfile.id); state.session = null; state.lastResult = record;
  persistActive(); processAchievements(oldLevel); playTone(sum.percent >= 50);
  toast(reason === 'time' ? 'කාලය අවසන් — ප්‍රශ්නාවලි ප්‍රතිඵලය සුරකින ලදී.' : `Quiz සම්පූර්ණයි! ${sum.percent}% · +${s.xpEarned + bonus} XP`, 'success', 4800);
  go('quiz-result');
}
function modesLabel(mode) { return ({ quick: 'Quick Quiz', chapter: 'Chapter Quiz', mixed: 'Mixed Quiz', weak: 'Weak Topic Quiz', mistakes: 'Mistake Review', speed: 'Speed Challenge', survival: 'Survival Mode', daily: 'Daily Challenge' })[mode] || mode; }

function startExamConfig(cfg) {
  if (d.activeExam) { toast('කලින් ක්‍රියාත්මක විභාගයක් තිබේ.', 'warning'); return; }
  const pool = questions.filter(q => (cfg.chapterId === 'all' || q.chapterId === cfg.chapterId) && (cfg.difficulty === 'mixed' || q.difficulty === cfg.difficulty));
  if (!pool.length) { toast('තෝරාගත් පාඩම/මට්ටම සඳහා ප්‍රශ්න නැත.', 'error'); return; }
  d.activeExam = createExamSession(cfg, pool); persistActive(); go('exam');
  toast('විභාගය ආරම්භ විය! කාලය අවසන් වන තෙක් timer එක දිගටම ක්‍රියා කරයි.', 'info');
}
function submitExam(reason = 'manual') {
  const ex = d?.activeExam; if (!ex || ex.submitted) return;
  ex.submitted = true;
  const oldLevel = getLevelInfo(d.xp).level, sum = summarizeExam(ex);
  for (const q of ex.questions) {
    const selected = ex.answers[q.id];
    if (selected !== undefined) {
      recordAttemptOnly(d, selected === q.correctAnswer, q.chapterId, q.topic, 0);
      if (selected !== q.correctAnswer) updateExamMistake(q, selected, q.options[selected]);
    }
  }
  const today = localDateKey(); d.activity[today] = d.activity[today] || { xp: 0, answered: 0 }; d.activity[today].answered += (sum.total - sum.unanswered);
  const examRewardKey = `exam:${ex.id}`; if (!d.rewards.includes(examRewardKey)) { addXP(d, XP_RULES.exam); d.rewards.push(examRewardKey); }
  const review = ex.questions.map(q => { const sel = ex.answers[q.id]; return { question: q.question, selectedLabel: sel !== undefined ? q.options[sel] : '', correctLabel: q.options[q.correctAnswer], isCorrect: sel !== undefined && sel === q.correctAnswer, explanation: q.explanation }; });
  const record = { id: ex.id, name: ex.name, date: new Date().toISOString(), total: sum.total, correct: sum.correct, incorrect: sum.incorrect, unanswered: sum.unanswered, marks: sum.marks, percent: sum.percentage, percentage: sum.percentage, timeTakenSec: sum.timeTakenSec, byChapter: sum.byChapter, questionIds: ex.questions.map(q => q.id), review, reason };
  d.examHistory.unshift(record); if (d.examHistory.length > 100) d.examHistory.length = 100; d.activeExam = null;
  closeModal(); persistActive(); processAchievements(oldLevel); state.lastExamResult = record; playTone(sum.percentage >= 50);
  toast(reason === 'auto' ? 'කාලය අවසන් — විභාගය ස්වයංක්‍රීයව submit විය.' : 'විභාගය සාර්ථකව submit විය!', 'success', 4800);
  go('exam-result');
}
function updateExamMistake(q, index, label) {
  const m = d.mistakes[q.id] || { questionId: q.id, id: q.id, incorrectAttempts: 0 }; m.chapterId = q.chapterId; m.topic = q.topic;
  m.selectedAnswer = index; m.selectedAnswerLabel = label; m.lastAttemptAt = new Date().toISOString(); m.incorrectAttempts = (m.incorrectAttempts || 0) + 1; m.mastered = false; d.mistakes[q.id] = m;
}

function updateFlashcardStatus(value) {
  const deck = getFlashDeck(), card = deck[state.flashIndex || 0]; if (!card) return;
  d.flashcards[card.id] = value; state.flashMarkedIds.add(card.id); state.flashReviewedCount = state.flashMarkedIds.size;
  const allChapterCards = flashcards.filter(f => f.chapterId === card.chapterId);
  if (allChapterCards.filter(f => d.flashcards[f.id]).length >= Math.min(3, allChapterCards.length)) {
    const cp = d.chapterProgress[card.chapterId] || {}; cp.flashcardsDone = true; d.chapterProgress[card.chapterId] = cp;
  }
  if (state.flashMarkedIds.size >= Math.min(3, deck.length) && !state.flashCountedSession) { state.flashCountedSession = true; touchActivity(d, 0, 0); toast('Flashcard පුනරාවර්තනය සටහන් විය — Daily Streak යාවත්කාලීනයි!', 'success'); }
  persistActive(); processAchievements();
  state.flashFlipped = false;
  if (state.flashIndex < getFlashDeck().length - 1) state.flashIndex++; else state.flashIndex = 0;
  renderRoute();
}

function closeSidebar() { appEl.sidebar.classList.remove('open'); appEl.backdrop.classList.add('hidden'); }
function toggleSidebar() { const open = appEl.sidebar.classList.toggle('open'); appEl.backdrop.classList.toggle('hidden', !open); }

// Delegated button and link interactions
document.addEventListener('click', (event) => {
  if (event.target.matches('[data-backdrop="true"]')) { closeModal(); return; }
  const btn = event.target.closest('[data-action]'); if (!btn) { if (event.target.closest('.sidebar a')) closeSidebar(); return; }
  const a = btn.dataset.action;
  if (btn.tagName === 'A' && !['continue-learning'].includes(a)) return;
  event.preventDefault();
  switch (a) {
    case 'select-profile': selectProfile(btn.dataset.id); break;
    case 'edit-profile': openProfileModal(profiles.find(p => p.id === btn.dataset.id)); break;
    case 'new-profile': openProfileModal(); break;
    case 'welcome-lang': state.welcomeLang = btn.dataset.lang; renderWelcome(); break;
    case 'switch-profile': switchProfile(); break;
    case 'toggle-sidebar': toggleSidebar(); break;
    case 'close-modal': case 'cancel-modal': closeModal(); break;
    case 'confirm-modal': { const cb = state.confirmCallback; closeModal(); if (typeof cb === 'function') cb(); break; }
    case 'quick-lang': if (d) { d.settings.language = d.settings.language === 'en' ? 'si' : 'en'; state.welcomeLang = d.settings.language; persistActive(); renderRoute(); } break;
    case 'quick-theme': if (d) { d.settings.theme = d.settings.theme === 'light' ? 'dark' : 'light'; persistActive(); renderRoute(); } break;
    case 'continue-learning': go(`lesson/${d.lastLesson || chapters[0].id}`); break;
    case 'quick-start': startQuiz({ mode: 'quick', count: 10, difficulty: 'mixed', chapterId: 'all' }); break;
    case 'quick-exam': startExamConfig({ name: 'Mini Mock Examination', chapterId: 'all', count: 10, difficulty: 'mixed', durationMin: 15 }); break;
    case 'open-quiz-config': state.quizMode = 'chapter'; go('quiz'); break;
    case 'back-to-quiz-setup': state.session = null; Storage.clearSession(activeProfile.id); go('quiz'); renderRoute(); break;
    case 'go-chapters': go('chapters'); break;
    case 'go-exam-setup': d.activeExam = null; go('exam'); renderRoute(); break;
    case 'open-lesson': state.currentLesson = btn.dataset.id; go(`lesson/${btn.dataset.id}`); break;
    case 'start-chapter-quiz': startQuiz({ mode: 'chapter', chapterId: btn.dataset.id, count: 5, difficulty: d.settings.difficulty || 'mixed' }); break;
    case 'start-chapter-test': startQuiz({ mode: 'chapter', chapterId: btn.dataset.id, count: 5, test: true, difficulty: 'mixed' }); break;
    case 'lesson-mode': state.lessonMode = btn.dataset.mode; renderRoute(); break;
    case 'toggle-bookmark': { const cp = d.chapterProgress[btn.dataset.id] || {}; cp.bookmarked = !cp.bookmarked; d.chapterProgress[btn.dataset.id] = cp; persistActive(); renderRoute(); break; }
    case 'complete-lesson': {
      const cid = btn.dataset.id, cp = d.chapterProgress[cid] || {}, oldLevel = getLevelInfo(d.xp).level; cp.lessonCompleted = true; cp.lastVisited = true; d.chapterProgress[cid] = cp; d.lastLesson = cid;
      if (!d.rewards.includes(`lesson:${cid}`)) { addXP(d, XP_RULES.lesson); d.rewards.push(`lesson:${cid}`); } else touchActivity(d, 0, 0);
      persistActive(); processAchievements(oldLevel); toast('Lesson එක සම්පූර්ණ ලෙස සුරකින ලදී! +XP', 'success'); renderRoute(); break;
    }
    case 'mark-notes': { const cid = btn.dataset.id, cp = d.chapterProgress[cid] || {}; cp.notesRead = true; d.chapterProgress[cid] = cp; touchActivity(d, 0, 0); persistActive(); processAchievements(); toast('Short Notes කියවා අවසන් ලෙස සුරකින ලදී.', 'success'); renderRoute(); break; }
    case 'flash-for-chapter': state.flashChapter = btn.dataset.id; state.flashFilter = 'all'; state.flashIndex = 0; state.flashFlipped = false; go('flashcards'); renderRoute(); break;
    case 'flip-card': state.flashFlipped = !state.flashFlipped; renderRoute(); break;
    case 'flash-prev': state.flashIndex = Math.max(0, (state.flashIndex || 0) - 1); state.flashFlipped = false; renderRoute(); break;
    case 'flash-next': { const n = getFlashDeck().length; state.flashIndex = n ? ((state.flashIndex || 0) + 1) % n : 0; state.flashFlipped = false; renderRoute(); break; }
    case 'flash-shuffle': state.flashShuffleSeed = `${Date.now()}-${Math.random()}`; state.flashIndex = 0; state.flashFlipped = false; renderRoute(); break;
    case 'flash-mark': updateFlashcardStatus(btn.dataset.value); break;
    case 'start-mistakes': if (mistakesPool().length) startQuiz({ mode: 'mistakes', ids: mistakesPool().map(q => q.id), count: mistakesPool().length }); else toast('නිවැරදි කළ යුතු active mistakes නැත!', 'info'); break;
    case 'review-single-mistake': startQuiz({ mode: 'mistakes', ids: [btn.dataset.id], count: 1 }); break;
    case 'start-weak-quiz': startQuiz({ mode: 'weak', count: 10, chapterId: 'all', difficulty: 'mixed' }); break;
    case 'start-weak-chapter': startQuiz({ mode: 'chapter', chapterId: btn.dataset.id, count: 5, difficulty: 'mixed' }); break;
    case 'start-filtered-quiz': { const ids = getPastPool(state.pastFilters).map(q => q.id); startQuiz({ mode: 'chapter', ids, pool: questions, count: ids.length }); break; }
    case 'reveal-model': { const id = btn.dataset.id, ta = document.querySelector(`[data-sq-answer="${CSS.escape(id)}"]`), prev = d.structured[id] || {}; if (ta) prev.answer = ta.value; d.structured[id] = prev; state.revealedSQ = { ...state.revealedSQ, [id]: !state.revealedSQ[id] }; persistActive(); renderRoute(); break; }
    case 'select-quiz-mode': state.quizMode = btn.dataset.mode; renderRoute(); break;
    case 'start-survival-now': startQuiz({ mode: 'survival', count: questions.length, chapterId: 'all', difficulty: 'mixed' }); break;
    case 'start-daily': startDaily(); break;
    case 'answer-option': submitCurrentPracticeAnswer(Number(btn.dataset.index)); break;
    case 'next-practice': nextPractice(1); break;
    case 'prev-practice': nextPractice(-1); break;
    case 'finish-quiz': {
      const s = state.session, left = s ? s.questions.length - Object.keys(s.answers).length : 0;
      if (left > 0) confirmAction('ප්‍රශ්නාවලිය මෙතැනින් අවසන් කරන්නද?', `තවම ප්‍රශ්න ${left}ක් පිළිතුරු නොලදී ඇත. සම්පූර්ණ කළ ප්‍රශ්නවල ප්‍රතිඵල සුරකිනු ලැබේ.`, 'ප්‍රතිඵල බලන්න', () => finishPractice('manual')); else finishPractice('manual'); break;
    }
    case 'exit-quiz': confirmAction('ප්‍රශ්නාවලියෙන් පිටවෙන්නද?', 'මෙතෙක් දුන් පිළිතුරුවල ලකුණු XP එකතු වී ඇත. මෙම session එක නවත්වා Dashboard වෙත යන්නද?', 'පිටවෙන්න', () => { Storage.clearSession(activeProfile.id); state.session = null; go('dashboard'); }); break;
    case 'retry-last-quiz': { const c = state.lastQuizConfig || state.lastResult || {}; startQuiz({ mode: c.mode === 'chapter' ? 'chapter' : c.mode || 'quick', chapterId: c.chapterId || 'all', count: c.total || c.count || 10, difficulty: c.difficulty || 'mixed' }); break; }
    case 'exam-preset': { const c = document.getElementById('exam-count'), m = document.getElementById('exam-time'); if (c && m) { c.value = btn.dataset.count; m.value = btn.dataset.duration; toast('Preset එක form එකට යෙදියා ඇත.', 'info'); } break; }
    case 'resume-exam': renderRoute(); break;
    case 'exam-answer': if (d.activeExam) { const ex = d.activeExam, q = ex.questions[ex.current]; ex.answers[q.id] = Number(btn.dataset.index); persistActive(); renderRoute(); } break;
    case 'exam-prev': if (d.activeExam) { d.activeExam.current = Math.max(0, d.activeExam.current - 1); persistActive(); renderRoute(); } break;
    case 'exam-next': if (d.activeExam) { d.activeExam.current = Math.min(d.activeExam.questions.length - 1, d.activeExam.current + 1); persistActive(); renderRoute(); } break;
    case 'exam-jump': if (d.activeExam) { d.activeExam.current = Number(btn.dataset.index); persistActive(); renderRoute(); } break;
    case 'exam-flag': if (d.activeExam) { const ex = d.activeExam, id = ex.questions[ex.current].id, pos = ex.flagged.indexOf(id); if (pos >= 0) ex.flagged.splice(pos, 1); else ex.flagged.push(id); persistActive(); renderRoute(); } break;
    case 'request-submit-exam': { const ex = d.activeExam; if (!ex) break; const answered = Object.keys(ex.answers).length; confirmAction('විභාගය සමර්පණය කරන්නද?', `පිළිතුරු දුන්: ${answered}/${ex.questions.length}. Submit කළ පසු වෙනස් කළ නොහැක.`, 'Submit Exam', () => submitExam('manual')); break; }
    case 'retry-exam-weak': { const perf = Object.entries(d.examHistory[0]?.byChapter || {}).map(([id, s]) => ({ id, pct: s.total ? s.correct / s.total : 0 })).sort((a, b) => a.pct - b.pct); startExamConfig({ name: 'Weak Topics Retake', chapterId: perf[0]?.id || 'all', count: 10, difficulty: 'mixed', durationMin: 15 }); break; }
    case 'analytics-range': state.analyticsRange = btn.dataset.range; renderRoute(); break;
    case 'leaderboard-filter': state.leaderboardFilter = btn.dataset.filter; renderRoute(); break;
    case 'settings-tab': state.settingsTab = btn.dataset.tab; renderRoute(); break;
    case 'export-backup': { const allData = Object.fromEntries(profiles.map(p => [p.id, ensureProfileData(p)])); downloadJSON(Storage.exportBackup(profiles, allData), `ict-quiz-arena-backup-${localDateKey()}.json`); toast('Backup file එක export විය.', 'success'); break; }
    case 'confirm-reset-profile': confirmAction('මෙම profile ප්‍රගතිය Reset කරන්නද?', 'XP, ප්‍රශ්න ඉතිහාසය, mistakes සහ badges සියල්ලම මැකෙනු ලැබේ. මෙය හරහා වෙනත් profile එකකට බලපෑමක් වන්නේ නැත.', 'Reset Profile', () => { const mode = activeProfile.mode; d = createProfileData(mode); Storage.clearSession(activeProfile.id); persistActive(); state.session = null; state.lastResult = null; state.settingsTab = 'general'; toast('මෙම profile ප්‍රගතිය නැවත මූලික අවස්ථාවට පත් කළා.', 'success'); go('settings'); renderRoute(); }, true); break;
    case 'confirm-reset-all': confirmAction('සියලුම Profiles Reset කරන්නද?', 'බ්‍රව්සරයේ ඇති සියලු profile දත්ත මැකී default profiles දෙකක් සාදනු ලැබේ.', 'සියල්ල Reset කරන්න', () => { profiles.forEach(p => Storage.removeData(p.id)); profiles = createDefaultProfiles(); Storage.saveProfiles(profiles); profiles.forEach(ensureProfileData); Storage.setActiveProfileId(null); switchProfile(true); toast('සියලු profiles නැවත සකසා ඇත.', 'success'); }, true); break;
    case 'admin-type': state.adminType = btn.dataset.type; renderRoute(); break;
    case 'edit-question': state.editQuestion = structuredClone(questions.find(q => q.id === btn.dataset.id)); renderRoute(); break;
    case 'cancel-edit-question': state.editQuestion = null; renderRoute(); break;
    case 'delete-question': confirmAction('මෙම ප්‍රශ්නය delete කරන්නද?', 'මෙම browser එකේ question bank එකෙන් ප්‍රශ්නය ඉවත් වේ. Mistake records තුළ තිබුණද අදාළ ප්‍රශ්නය පෙන්විය නොහැකි වේ.', 'Delete', () => { custom.questions = custom.questions.filter(q => q.id !== btn.dataset.id); Storage.setCustom('customQuestions', custom.questions); if (!deletedQuestionIds.includes(btn.dataset.id)) deletedQuestionIds.push(btn.dataset.id); Storage.setCustom('deletedQuestions', deletedQuestionIds); reloadBank(); toast('ප්‍රශ්නය delete කළා.', 'success'); renderRoute(); }, true); break;
    case 'export-questions': downloadJSON(questions, 'ict-question-bank.json'); toast('Question bank JSON export විය.', 'success'); break;
    case 'edit-chapter': state.editChapter = structuredClone(chapters.find(c => c.id === btn.dataset.id)); renderRoute(); break;
    case 'edit-flashcard': { const f = flashcards.find(x => x.id === btn.dataset.id); if (f) state.editFlashcard = structuredClone(f); renderRoute(); break; }
    default: break;
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target.closest('[data-form]'); if (!form) return; event.preventDefault();
  const fd = new FormData(form), kind = form.dataset.form;
  if (kind === 'profile-modal') {
    const name = String(fd.get('name') || '').trim(), id = String(fd.get('id') || ''), mode = String(fd.get('mode') || '2027'), avatar = String(fd.get('avatar') || 'avatar_1');
    if (!name) { toast('Display name එකක් ඇතුළත් කරන්න.', 'error'); return; }
    if (id) { const p = profiles.find(x => x.id === id); if (p) { p.name = name; p.mode = mode; p.avatar = avatar; Storage.saveProfiles(profiles); if (activeProfile?.id === p.id) { d.settings.mode = mode; persistActive(); } } closeModal(); toast('Profile විස්තර update විය.', 'success'); renderRoute(); }
    else { const p = createProfile(name, mode, avatar); profiles.push(p); const data = ensureProfileData(p); data.settings.mode = mode; Storage.saveData(p.id, data); Storage.saveProfiles(profiles); closeModal(); toast('නව Profile එක සාර්ථකව සාදන ලදී!', 'success'); selectProfile(p.id); }
  } else if (kind === 'start-quiz') {
    let mode = String(fd.get('mode') || 'quick'), chapterId = String(fd.get('chapterId') || 'all'), difficulty = String(fd.get('difficulty') || 'mixed'), count = Number(fd.get('count') || 10), timed = fd.has('timed');
    if (mode === 'quick') { chapterId = 'all'; difficulty = 'mixed'; count = 10; timed = false; }
    if (mode === 'survival') { count = questions.length; chapterId = 'all'; }
    if (mode === 'daily') { startDaily(); return; }
    startQuiz({ mode, chapterId, difficulty, count, timed });
  } else if (kind === 'start-exam') {
    startExamConfig({ name: String(fd.get('name') || 'ICT Practice Exam').trim(), chapterId: String(fd.get('chapterId') || 'all'), count: Math.max(1, Number(fd.get('count') || 10)), difficulty: String(fd.get('difficulty') || 'mixed'), durationMin: Math.max(1, Number(fd.get('durationMin') || 15)) });
  } else if (kind === 'self-score') {
    const id = form.dataset.id, sq = structured.find(x => x.id === id); if (!sq || d.structured[id]?.score !== undefined) return;
    const score = Math.min(sq.marks, Math.max(0, Number(fd.get('score') || 0))), ta = document.querySelector(`[data-sq-answer="${CSS.escape(id)}"]`);
    const oldLevel = getLevelInfo(d.xp).level, xp = score * 2; addXP(d, xp); d.structured[id] = { score, xpAwarded: xp, answer: ta?.value || d.structured[id]?.answer || '', date: new Date().toISOString() };
    persistActive(); processAchievements(oldLevel); toast(`Self-assessment ලකුණු ${score}/${sq.marks} සුරකින ලදී · +${xp} XP`, 'success'); renderRoute();
  } else if (kind === 'save-settings') {
    const name = String(fd.get('name') || '').trim(); if (!name) { toast('නම හිස් විය නොහැක.', 'error'); return; }
    activeProfile.name = name; activeProfile.mode = String(fd.get('mode')); activeProfile.avatar = String(fd.get('avatar') || activeProfile.avatar);
    Object.assign(d.settings, { mode: activeProfile.mode, language: String(fd.get('language')), theme: String(fd.get('theme')), dailyGoal: Math.min(200, Math.max(1, Number(fd.get('dailyGoal')))), difficulty: String(fd.get('difficulty')), count: Number(fd.get('count')), sound: fd.has('sound'), animations: fd.has('animations') });
    persistActive(); toast('සැකසුම් සාර්ථකව update විය.', 'success'); renderRoute();
  } else if (kind === 'save-question') {
    const options = ['A', 'B', 'C', 'D'].map(l => String(fd.get('option' + l) || '').trim()), qText = String(fd.get('question') || '').trim(), explanation = String(fd.get('explanation') || '').trim(), ca = Number(fd.get('correctAnswer'));
    if (!qText || options.some(o => !o) || !explanation || ![0, 1, 2, 3].includes(ca)) { toast('සියලු fields නිවැරදිව පුරවන්න. Options හතරම අවශ්‍යයි.', 'error'); return; }
    const id = String(fd.get('id') || '') || `CUSTOM-${Date.now().toString(36).toUpperCase()}`;
    const q = { id, chapterId: String(fd.get('chapterId')), topic: String(fd.get('topic') || '').trim(), question: qText, options, correctAnswer: ca, explanation, difficulty: String(fd.get('difficulty')), type: 'mcq', language: String(fd.get('language')), source: String(fd.get('source') || 'original_practice') };
    custom.questions = [...custom.questions.filter(x => x.id !== id), q]; Storage.setCustom('customQuestions', custom.questions);
    deletedQuestionIds = deletedQuestionIds.filter(x => x !== id); Storage.setCustom('deletedQuestions', deletedQuestionIds);
    state.editQuestion = null; reloadBank(); toast('ප්‍රශ්නය සාර්ථකව සුරකින ලදී!', 'success'); renderRoute();
  } else if (kind === 'save-chapter') {
    const id = String(fd.get('id') || '') || `chapter_custom_${Date.now().toString(36)}`;
    const ch = { id, number: Math.max(1, Number(fd.get('number'))), title: String(fd.get('title')).trim(), titleSi: String(fd.get('titleSi')).trim(), description: String(fd.get('descriptionSi')).trim(), descriptionSi: String(fd.get('descriptionSi')).trim(), subtopics: String(fd.get('subtopics')).split(',').map(s => s.trim()).filter(Boolean) };
    if (!ch.title || !ch.titleSi || !ch.subtopics.length) { toast('Chapter fields නිවැරදිව පුරවන්න.', 'error'); return; }
    custom.chapters = [...custom.chapters.filter(x => x.id !== id), ch]; Storage.setCustom('customChapters', custom.chapters); state.editChapter = null; reloadBank(); toast('Chapter එක සුරකින ලදී.', 'success'); renderRoute();
  } else if (kind === 'save-lesson') {
    const titleSi = String(fd.get('titleSi')).trim(), exp = String(fd.get('explanation')).trim(), notes = String(fd.get('notes')).trim();
    if (!titleSi || !exp || !notes) { toast('Lesson fields හිස්ව තබන්න එපා.', 'error'); return; }
    const l = { id: `lesson_custom_${Date.now().toString(36)}`, chapterId: String(fd.get('chapterId')), titleSi, titleEn: titleSi, objectivesSi: [`${titleSi} පිළිබඳ අවබෝධය වර්ධනය කිරීම`], explanationSi: exp.split('\n').filter(Boolean), keyTerms: [], exampleSi: 'පන්ති කාමර උදාහරණය සමඟ පුනරාවර්තනය කරන්න.', notesSi: notes.split('\n').filter(Boolean), summarySi: `${titleSi} — පාඩමේ සාරාංශය කියවා ප්‍රශ්නවලට පිළිතුරු දෙන්න.`, diagram: 'flow' };
    custom.lessons = [...custom.lessons, l]; Storage.setCustom('customLessons', custom.lessons); reloadBank(); toast('නව Lesson එක එක් විය. Chapter page එකේ පෙන්වයි.', 'success'); renderRoute();
  } else if (kind === 'save-flashcard') {
    const frontSi = String(fd.get('frontSi')).trim(), backSi = String(fd.get('backSi')).trim(); if (!frontSi || !backSi) { toast('Front සහ Back fields පුරවන්න.', 'error'); return; }
    const id = String(fd.get('id') || '') || `FC-CUSTOM-${Date.now().toString(36)}`, f = { id, chapterId: String(fd.get('chapterId')), frontSi, front: frontSi, backSi, example: String(fd.get('example') || '') };
    custom.flashcards = [...custom.flashcards.filter(x => x.id !== id), f]; Storage.setCustom('customFlashcards', custom.flashcards); state.editFlashcard = null; reloadBank(); toast('Flashcard එක සුරකින ලදී.', 'success'); renderRoute();
  }
});

function updateLiveFilter(target) {
  const key = target.dataset.input;
  const map = { 'chapter-search': 'chapterSearch', 'mistake-search': 'mistakeSearch', 'admin-search': 'adminSearch' }, prop = map[key]; if (!prop) return;
  state[prop] = target.value; clearTimeout(state.searchTimer);
  state.searchTimer = setTimeout(() => { renderRoute(); const el = document.querySelector(`[data-input="${key}"]`); if (el) { el.focus(); const n = el.value.length; el.setSelectionRange?.(n, n); } }, 220);
}
document.addEventListener('input', e => { if (e.target.dataset.input) updateLiveFilter(e.target); });
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.dataset.change) {
    const c = el.dataset.change, v = el.value;
    if (c === 'chapter-filter') state.chapterFilter = v;
    if (c === 'flash-chapter') { state.flashChapter = v; state.flashIndex = 0; state.flashFlipped = false; }
    if (c === 'flash-filter') { state.flashFilter = v; state.flashIndex = 0; }
    if (c === 'past-filter') state.pastFilters[el.dataset.field] = v;
    if (c === 'mistake-chapter') state.mistakeChapter = v;
    if (c === 'mistake-filter') state.mistakeFilter = v;
    if (c === 'mistake-sort') state.mistakeSort = v;
    if (c === 'admin-chapter') state.adminChapter = v;
    if (c === 'admin-diff') state.adminDiff = v;
    renderRoute(); return;
  }
  if (el.dataset.file === 'import-progress') {
    try {
      const parsed = JSON.parse(await el.files[0].text()), check = Storage.validateBackup(parsed);
      if (!check.ok) { toast(check.message, 'error', 6000); el.value = ''; return; }
      for (const old of profiles) Storage.removeData(old.id);
      profiles = parsed.profiles; Storage.saveProfiles(profiles); profiles.forEach(p => Storage.saveData(p.id, parsed.dataByProfile[p.id]));
      if (parsed.custom) { custom.questions = parsed.custom.questions || []; custom.chapters = parsed.custom.chapters || []; custom.lessons = parsed.custom.lessons || []; custom.flashcards = parsed.custom.flashcards || []; Storage.setCustom('customQuestions', custom.questions); Storage.setCustom('customChapters', custom.chapters); Storage.setCustom('customLessons', custom.lessons); Storage.setCustom('customFlashcards', custom.flashcards); reloadBank(); }
      Storage.setActiveProfileId(null); activeProfile = null; d = null; switchProfile(true); toast('Backup දත්ත validate කර සාර්ථකව import විය!', 'success');
    } catch { toast('JSON file එක කියවිය නොහැක — වලංගු backup file එකක් තෝරන්න.', 'error'); }
  } else if (el.dataset.file === 'import-questions') {
    try {
      const parsed = JSON.parse(await el.files[0].text()), list = Array.isArray(parsed) ? parsed : parsed.questions;
      if (!Array.isArray(list) || !list.length) throw new Error('empty');
      const valid = list.filter(q => q && typeof q.question === 'string' && q.question.trim() && Array.isArray(q.options) && q.options.length === 4 && q.options.every(Boolean) && Number.isInteger(q.correctAnswer) && q.correctAnswer >= 0 && q.correctAnswer <= 3 && q.chapterId && q.explanation);
      if (valid.length !== list.length) { toast(`${list.length - valid.length} ප්‍රශ්න වලංගු නොවේ. කිසිවක් import කර නැත — fields පරීක්ෂා කරන්න.`, 'error', 6000); return; }
      valid.forEach(q => { q.type ||= 'mcq'; q.difficulty ||= 'beginner'; q.language ||= 'si'; q.source ||= 'original_practice'; });
      custom.questions = mapOverrides(custom.questions, valid); Storage.setCustom('customQuestions', custom.questions); deletedQuestionIds = deletedQuestionIds.filter(id => !valid.some(q => q.id === id)); Storage.setCustom('deletedQuestions', deletedQuestionIds); reloadBank();
      toast(`ප්‍රශ්න ${valid.length}ක් import විය!`, 'success'); renderRoute();
    } catch { toast('Questions JSON එක වලංගු නොවේ. Question object array එකක් විය යුතුය.', 'error'); }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (appEl.modal.innerHTML) closeModal(); else closeSidebar(); return; }
  if (appEl.modal.innerHTML) {
    if (e.key === 'Tab') { const focusables = Array.from(appEl.modal.querySelectorAll('button,input,select,textarea,a[href]')).filter(x => !x.disabled); if (focusables.length) { const first = focusables[0], last = focusables[focusables.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } } } return;
  }
  const tag = document.activeElement?.tagName; if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag)) {
    if (!(e.key === ' ' && document.activeElement?.dataset.action === 'flip-card')) return;
  }
  if (location.hash.startsWith('#/flashcards') && e.key === ' ') { e.preventDefault(); state.flashFlipped = !state.flashFlipped; renderRoute(); }
  if (location.hash.startsWith('#/quiz') && state.session) {
    if (['1', '2', '3', '4'].includes(e.key) && state.session.answers[state.session.current] === undefined) { e.preventDefault(); submitCurrentPracticeAnswer(Number(e.key) - 1); }
    else if (e.key === 'Enter' && state.session.answers[state.session.current] !== undefined) { e.preventDefault(); nextPractice(1); }
  }
});

appEl.backdrop.addEventListener('click', closeSidebar);
window.addEventListener('hashchange', () => { if (state.inApp) renderRoute(); });

setInterval(() => {
  if (!d) return;
  if (state.session && !state.session.finished && state.session.deadline && routeInfo().route === 'quiz') {
    const left = Math.max(0, Math.ceil((state.session.deadline - Date.now()) / 1000)), clock = document.getElementById('practice-clock');
    if (clock) { clock.innerHTML = `${icon('clock')} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; clock.classList.toggle('danger', left <= 30); }
    if (left <= 0) finishPractice('time');
  }
  if (d.activeExam) {
    const left = Math.max(0, Math.ceil((d.activeExam.deadline - Date.now()) / 1000));
    document.querySelectorAll('[data-exam-clock]').forEach(el => { el.innerHTML = `${icon('clock')} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; el.classList.toggle('danger', left <= 60); });
    if (left <= 0) submitExam('auto');
  }
}, 1000);

async function boot() {
  try {
    const [chs, qs, ls, fcs, sqs] = await Promise.all([fetchJSON('data/chapters.json'), fetchJSON('data/questions.json'), fetchJSON('data/lessons.json'), fetchJSON('data/flashcards.json'), fetchJSON('data/structured.json')]);
    builtin = { chapters: chs, questions: qs, lessons: ls, flashcards: fcs }; structured = sqs;
    custom = { questions: Storage.getCustom('customQuestions', []), chapters: Storage.getCustom('customChapters', []), lessons: Storage.getCustom('customLessons', []), flashcards: Storage.getCustom('customFlashcards', []) };
    deletedQuestionIds = Storage.getCustom('deletedQuestions', []); reloadBank();
    profiles = Storage.getProfiles();
    if (!Array.isArray(profiles) || !profiles.length) { profiles = createDefaultProfiles(); Storage.saveProfiles(profiles); profiles.forEach(ensureProfileData); }
    profiles.forEach(ensureProfileData);
    applyAppearance(); renderWelcome();
  } catch (err) {
    console.error(err);
    appEl.welcome.innerHTML = `<div class="card" style="margin:40px auto;max-width:680px"><h2>ICT Quiz Arena පූරණය වීමට අසමත් විය</h2><p>Data JSON files ලබා ගැනීමට අසමත් විය. කරුණාකර VS Code Live Server හරහා හෝ web server එකකින් run කරන්න (file:// protocol හරහා නොවේ).</p><button class="btn btn-primary" onclick="location.reload()">නැවත උත්සාහ කරන්න</button></div>`;
  }
}
boot();
