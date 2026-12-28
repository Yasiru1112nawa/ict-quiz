import { esc, icon, chapterOptions, difficultyOptions, difficultySi, fmtClock, fmtDate, emptyState } from './ui.js';
import { summarizeSession } from './quiz.js';
import { summarizeExam } from './exam.js';
import { localDateKey } from './storage.js';

const modes = [
  ['quick', 'bolt', 'Quick Quiz', 'ප්‍රශ්න 10ක්, timer නැත, වහා feedback එකක්'],
  ['chapter', 'layers', 'Chapter Quiz', 'තෝරාගත් පාඩමේ මට්ටම අනුව පුනරාවර්තනය'],
  ['mixed', 'grid', 'Mixed Quiz', 'වෙනස් පාඩම්වලින් ප්‍රශ්න හිතාමතා'],
  ['weak', 'target', 'Weak Topic Quiz', 'ඔබේ ප්‍රතිඵල අනුව දුර්වල පාඩම්වලින්'],
  ['mistakes', 'refresh', 'Mistake Review', 'වැරදි ප්‍රශ්න නිවැරදි කර Mastered කරගන්න'],
  ['speed', 'clock', 'Speed Challenge', 'ප්‍රශ්නයකට තත්පර 15 බැගින් වේගවත් පිළිතුරු'],
  ['survival', 'shield', 'Survival Mode', 'Lives 3ක් — වැරදි වුවහොත් life එකක් අඩු වේ'],
  ['daily', 'sun', 'Daily Challenge', 'දිනයට එකම ප්‍රශ්න set එකක් · දෛනික XP ප්‍රතිලාභ']
];

export function quizSetupView(ctx) {
  const { chapters, d, state, mistakesPool, weakPool } = ctx;
  const selected = state.quizMode || 'quick', st = d.settings;
  return `<div class="stack"><div class="section-head"><div><h1>Quiz Arena · ප්‍රශ්නාවලි මාදිලිය</h1><p>ඔබට ගැළපෙන mode එක තෝරා, ප්‍රශ්න මට්ටම සහ ප්‍රමාණය සකසා ආරම්භ කරන්න. Keyboard keys 1–4 භාවිත කළ හැකිය.</p></div><span class="badge badge-cyan">${Object.keys(d.mistakes).filter(k => !d.mistakes[k].mastered).length} active mistakes</span></div>
  <div class="mode-grid">${modes.map(([id, ic, title, desc]) => `<button class="mode-card ${selected === id ? 'selected' : ''}" data-action="select-quiz-mode" data-mode="${id}"><div class="mode-icon">${icon(ic)}</div><h3>${title}</h3><p>${desc}</p><span class="small text-cyan" style="margin-top:auto">${selected === id ? '✓ තෝරා ඇත' : 'තෝරන්න →'}</span></button>`).join('')}</div>
  ${selected === 'daily' ? `<div class="card">${dailyInner(ctx)}</div>` : `<form class="card" data-form="start-quiz">
    <div class="row between" style="margin-bottom:18px"><h2 style="margin:0">${modes.find(m => m[0] === selected)?.[2]} සැකසුම්</h2><span class="badge">+10 XP / නිවැරදි පිළිතුර</span></div>
    ${(selected === 'mistakes' && mistakesPool().length === 0) ? `<p class="text-green small">ඉතිරි ඇතුළත් කිරීම්: ඔබට නිවැරදි කළ යුතු active mistakes නොමැත! පළමුව වෙනත් Quiz mode එකක් කර බලන්න.</p>` : ''}
    ${(selected === 'weak' && weakPool().length === 0) ? `<p class="small muted">දුර්වල මාතෘකා දත්ත තවම අඩු නිසා පළමුව ප්‍රශ්න කිහිපයක් විසඳා බලන්න; මේ විට mixed selection එකක් භාවිත වේ.</p>` : ''}
    <input type="hidden" name="mode" value="${esc(selected)}"><div class="form-grid">
      <div class="field"><label class="field-label" for="q-chapter">Chapter</label><select id="q-chapter" name="chapterId" ${['chapter', 'weak'].includes(selected) ? '' : ''}>${chapterOptions(chapters, selected === 'chapter' ? (st.defaultChapter || chapters[0].id) : 'all')}</select></div>
      <div class="field"><label class="field-label" for="q-diff">Difficulty</label><select id="q-diff" name="difficulty">${difficultyOptions(st.difficulty || 'mixed')}</select></div>
      <div class="field"><label class="field-label" for="q-count">Question Count</label><select id="q-count" name="count">${[5, 10, 20, 30, 50].map(n => `<option value="${n}" ${Number(st.count) === n ? 'selected' : ''}>${n} questions</option>`).join('')}</select></div>
      <div class="field"><label class="field-label">Timer (Practice)</label><label class="setting-item" style="padding:8px 0;border:0"><span>ප්‍රශ්නයකට තත්පර 45 පමණ</span><span class="switch"><input type="checkbox" name="timed"><span></span></span></label></div>
    </div>
    <p class="small muted">Practice mode හිදී පිළිතුරු දුන් ගමන් explanation එක පෙන්වයි. Exam mode වෙනස්ව පිළිතුරු අවසන් වරට පමණක් පෙන්වයි.</p>
    <div class="row between" style="margin-top:20px"><button type="submit" class="btn btn-primary btn-lg" ${selected === 'mistakes' && !mistakesPool().length ? 'disabled' : ''}>${icon('bolt')} ප්‍රශ්නාවලිය ආරම්භ කරන්න</button><button type="button" class="btn btn-ghost" data-action="start-survival-now">Survival එකෙන් එක පටන් ගන්න</button></div>
  </form>`}</div>`;
}

export function activePracticeView(ctx) {
  const { state, chapters, t, d } = ctx, s = state.session;
  if (!s || !s.questions.length) return `<div class="card">${emptyState('bolt', 'ක්‍රියාශීලී ප්‍රශ්නාවලියක් නැත', 'නව ප්‍රශ්නාවලියක් ආරම්භ කර ගන්න.', 'Quiz Setup වෙත', 'back-to-quiz-setup')}</div>`;
  const idx = s.current, q = s.questions[idx], ans = s.answers[idx], answered = ans !== undefined;
  const total = s.questions.length, ch = chapters.find(c => c.id === q.chapterId);
  return `<div class="quiz-shell"><div class="quiz-topbar"><div class="quiz-pills"><span class="badge">ප්‍රශ්නය ${idx + 1} / ${total}</span><span class="badge badge-cyan">Session XP +${s.xpEarned}</span>${s.lives !== null ? `<span class="badge" title="Remaining lives">Lives: ${s.lives} ${'▮'.repeat(s.lives)}</span>` : ''}</div><div class="quiz-pills">${s.deadline ? `<div class="quiz-timer ${s.deadline - Date.now() < 30000 ? 'danger' : ''}" id="practice-clock">${icon('clock')} --:--</div>` : ''}<button class="btn btn-ghost btn-sm" data-action="exit-quiz">${icon('x')} ${t('exit')}</button></div></div>
  <div class="progress" style="margin-bottom:20px"><div class="progress-bar" style="width:${Math.round((idx + (answered ? 1 : 0)) / total * 100)}%"></div></div>
  <section class="question-card"><div class="question-meta"><div class="row"><span class="badge badge-muted">${esc(ch?.titleSi || q.chapterId)}</span><span class="badge">${esc(difficultySi(q.difficulty))}</span></div><span class="tiny muted">${esc(q.topic)} · ${esc(q.source || 'original_practice')}</span></div>
    <h2 class="question-title">${esc(q.question)}</h2>
    <div class="options-grid">${q.options.map((op, i) => {
      let cls = ''; if (answered) { if (i === q.correctAnswer) cls = 'correct'; else if (i === ans.selected) cls = 'wrong'; }
      return `<button class="option-btn ${cls}" data-action="answer-option" data-index="${i}" ${answered ? 'disabled' : ''}><span class="option-letter">${['A', 'B', 'C', 'D'][i] || i + 1}</span><span class="grow">${esc(op)}</span>${answered && i === q.correctAnswer ? icon('check') : answered && i === ans.selected ? icon('x') : ''}</button>`;
    }).join('')}</div>
    ${answered ? `<div class="feedback-box ${ans.correct ? 'ok' : 'no'}" role="status"><div class="feedback-head">${icon(ans.correct ? 'check' : 'x')} ${ans.correct ? t('correct') + ' +10 XP' : t('incorrect')}</div><p style="margin:0">${esc(q.explanation)}</p>${!ans.correct ? '<div class="tiny muted" style="margin-top:7px">✓ මෙම ප්‍රශ්නය ඔබේ Mistake Notebook එකට සුරකින ලදී.</div>' : ''}</div>` : ''}
    <div class="quiz-actions"><button class="btn btn-secondary" data-action="finish-quiz">${t('finish')}</button><div class="row">${idx > 0 ? `<button class="btn btn-ghost" data-action="prev-practice" ${!answered ? 'disabled' : ''}>පෙර</button>` : ''}<button class="btn btn-primary btn-lg" data-action="next-practice" ${!answered ? 'disabled' : ''}>${idx === total - 1 || s.lives === 0 ? 'ප්‍රතිඵල බලන්න' : t('next')} ${icon('arrow')}</button></div></div>
    <div class="tiny muted" style="margin-top:14px">Keyboard: පිළිතුරු දීමට 1–4 · ඊළඟ ප්‍රශ්නයට Enter (පිළිතුරු දුන් පසු)</div>
  </section></div>`;
}

export function quizResultView(ctx) {
  const { state, d, chapters } = ctx, r = state.lastResult;
  if (!r) return `<div class="card">${emptyState('chart', 'පෙන්විය හැකි ප්‍රතිඵලයක් නැත', 'ප්‍රශ්නාවලියක් සම්පූර්ණ කළ පසු විස්තර මෙහි පෙන්වයි.', 'Quiz ආරම්භ කරන්න', 'back-to-quiz-setup')}</div>`;
  const review = r.review || [];
  return `<div class="quiz-shell"><section class="result-hero"><span class="badge badge-green">ප්‍රශ්නාවලිය සාර්ථකව සුරකින ලදී</span><div class="score-big">${r.percent}%</div><h2>${r.percent >= 80 ? 'අපරිමිත ජයග්‍රහණයක්!' : r.percent >= 60 ? 'හොඳ ප්‍රගතියක් — තවත් පුනරාවර්තනයක්!' : 'දුර්වල කොටස් දැන් නිවැරදි කරගමු!'}</h2><p class="muted">නිවැරදි ${r.correct} · වැරදි ${r.incorrect} · නොපිළිතුරු ${r.unanswered || 0} / මුළු ${r.total}</p><div class="row" style="justify-content:center"><span class="badge badge-gold">මුළු XP ලාභය +${r.xpAwarded || 0}</span><span class="badge">මුළු XP: ${d.xp}</span></div><div class="result-actions"><button class="btn btn-primary" data-action="retry-last-quiz">${icon('refresh')} නැවත පුනරාවර්තනය</button><button class="btn btn-secondary" data-action="start-mistakes">වැරදි ප්‍රශ්න පමණක්</button><a class="btn btn-ghost" href="#/dashboard">Dashboard වෙත</a></div></section>
  <section class="card"><h2>ප්‍රශ්න අනුපිළිවෙලට ප්‍රතිචාර සමාලෝචනය</h2>${review.map((rv, i) => `<div class="review-item"><div class="row between"><span class="badge ${rv.correct ? 'badge-green' : 'badge-muted'}">${i + 1}. ${rv.correct ? 'නිවැරදි' : rv.selectedLabel ? 'වැරදි' : 'නොපිළිතුරු'}</span><span class="small muted">${esc(rv.topic || '')}</span></div><h3 style="margin-top:10px;line-height:1.6">${esc(rv.question)}</h3><div class="compare-answers"><div class="answer-note">ඔබේ පිළිතුර: <strong>${esc(rv.selectedLabel || 'පිළිතුරක් දී නැත')}</strong></div><div class="answer-note">නිවැරදි පිළිතුර: <strong class="text-green">${esc(rv.correctLabel)}</strong></div></div><p class="small muted" style="margin-top:10px">${esc(rv.explanation)}</p></div>`).join('')}</section>
  <p class="tiny muted">සටහන: දිනවල නොවේ, XP දෙගුණ වීම වැළැක්වීමට quiz session ID එක අනුව පිළිතුරු එක වරක් පමණක් ලියාපදිංචි වේ.</p></div>`;
}

function dailyInner(ctx) {
  const { d } = ctx, today = localDateKey(), completed = d.daily?.date === today && d.daily?.completed;
  return `<div class="row between"><div><h2 style="margin-bottom:6px">${today} දෛනික අභ්‍යෝගය</h2><p class="muted small">ප්‍රශ්න 5ක් · අද දිනයට එකම set එකක් · සම්පූර්ණ කිරීමට විශේෂ +30 Daily XP</p></div><span class="badge ${completed ? 'badge-green' : 'badge-gold'}">${completed ? 'අද සම්පූර්ණයි ✓' : 'අදට තවම ලබා ගත හැකිය'}</span></div>${completed ? '<p class="small muted" style="margin-top:12px">ඔබ අද දිනයේ දෛනික ප්‍රතිලාභය දැන් ලබාගෙන අවසන්. නැවත පුනරාවර්තනය කළ හැකි නමුත් එකම Daily reward එකක් නැවත ලැබෙන්නේ නැත.</p>' : ''}<div class="row" style="margin-top:16px"><button class="btn btn-primary btn-lg" data-action="start-daily">${icon('sun')} ${completed ? 'නැවත පුනරාවර්තනය' : 'අද දිනයේ Challenge එක ආරම්භ කරන්න'}</button><a class="btn btn-secondary" href="#/flashcards">දෛනික Cards පුනරාවර්තනය</a></div>`;
}
export function dailyView(ctx) {
  return `<div class="stack"><div class="section-head"><div><h1>Daily Challenge · දෛනික අභ්‍යෝගය</h1><p>දිනය එකක් වෙනස් වුවහොත් අලුත් ප්‍රශ්න set එකක් එකතු වේ. ස්වයංක්‍රීයව local calendar date එක භාවිත කරයි.</p></div></div><div class="card">${dailyInner(ctx)}</div><div class="grid-3"><div class="card"><h3>1 · එකම ප්‍රශ්න Set</h3><p class="small muted">දිනය මත පදනම්ව ප්‍රශ්න 5ක් එකම අනුපිළිවෙලින් ලැබේ. බලන්න හිතාමතා shuffle නොවේ.</p></div><div class="card"><h3>2 · Daily XP +30</h3><p class="small muted">අද challenge එක සම්පූර්ණ කළ විට +30 සහ quiz completion +20 ද ඇතුළුව XP ලැබේ. නැවත දායාද කළ නොහැක.</p></div><div class="card"><h3>3 · Streak Protection</h3><p class="small muted">එකම දිනයේ ක්‍රියාකාරකම් කීයක් වුවත් streak එක එක දිනකින් පමණක් වැඩි වේ.</p></div></div></div>`;
}

export function examSetupView(ctx) {
  const { chapters, d } = ctx, active = d.activeExam;
  return `<div class="stack"><div class="section-head"><div><h1>Exam Mode · විභාග පුනරාවර්තනය</h1><p>කාලයේ සීමාව ඇතුළේ පිළිතුරු තෝරා, flag කර review කර, අවසානයේදී පමණක් නිවැරදි පිළිතුරු බලන්න.</p></div><span class="badge badge-gold">Practice Presets · නිල විභාග ප්‍රතිරූප නොවේ</span></div>
  ${active ? `<div class="card" style="border-color:rgba(251,191,36,.45)"><div class="row between"><div><h3 style="margin:0">කලින් ආරම්භ කළ විභාගයක් තවම ක්‍රියාත්මකයි</h3><p class="small muted" style="margin:4px 0 0">${esc(active.name)} · Timer එක real deadline එකක් මත පදනම්ව දිගටම ක්‍රියා කරයි.</p></div><div class="row"><button class="btn btn-primary" data-action="resume-exam">දිගටම කරගෙන යන්න</button><button class="btn btn-danger btn-sm" data-action="request-submit-exam">අවසන් කර සමර්පණය කරන්න</button></div></div></div>` : ''}
  <div class="card"><h3>Practice Presets</h3><div class="row">${[[10, 15, 'Mini Test · 10'], [20, 30, 'Chapter Test · 20'], [30, 45, 'Revision Test · 30'], [50, 60, 'Full Practice · 50']].map(([n, m, label]) => `<button class="btn btn-secondary btn-sm" data-action="exam-preset" data-count="${n}" data-duration="${m}">${label} (${m} min)</button>`).join('')}</div></div>
  <form class="card" data-form="start-exam"><div class="form-grid">
    <div class="field"><label class="field-label" for="exam-name">Exam name</label><input id="exam-name" name="name" value="A/L ICT Practice Examination" required></div>
    <div class="field"><label class="field-label" for="exam-ch">Chapter selection</label><select id="exam-ch" name="chapterId">${chapterOptions(chapters, 'all', 'Mixed Syllabus · සියලු පාඩම්')}</select></div>
    <div class="field"><label class="field-label" for="exam-count">Number of questions</label><input id="exam-count" type="number" name="count" min="1" max="100" value="10" required></div>
    <div class="field"><label class="field-label" for="exam-diff">Difficulty</label><select id="exam-diff" name="difficulty">${difficultyOptions('mixed')}</select></div>
    <div class="field"><label class="field-label" for="exam-time">Time limit (minutes)</label><input id="exam-time" type="number" name="durationMin" min="1" max="180" value="15" required></div>
  </div><div class="local-note">${icon('clock')}<div><strong>Refresh සහ Auto-submit</strong><br>දී ඇති deadline timestamp එක අනුව timer එක ක්‍රියා කරන නිසා page එක refresh කළත් කාලය නැවත ආරම්භ වන්නේ නැත. කාලය අවසන් වූ විට එක වරක් පමණක් ස්වයංක්‍රීයව submit වේ.</div></div>
  <button type="submit" class="btn btn-primary btn-lg" style="margin-top:20px" ${active ? 'disabled' : ''}>${icon('exam')} විභාගය ආරම්භ කරන්න</button></form></div>`;
}

export function activeExamView(ctx) {
  const { d, chapters } = ctx, ex = d.activeExam;
  if (!ex) return examSetupView(ctx);
  const q = ex.questions[ex.current];
  if (!q) return `<div class="card">Exam session error. <button class="btn btn-secondary" data-action="request-submit-exam">Submit</button></div>`;
  const selected = ex.answers[q.id], answeredCount = Object.keys(ex.answers).length;
  return `<div class="quiz-shell"><div class="exam-layout"><div>
    <div class="quiz-topbar"><div class="quiz-pills"><span class="badge">ප්‍රශ්නය ${ex.current + 1}/${ex.questions.length}</span><span class="badge badge-muted">${answeredCount} පිළිතුරු දී ඇත</span></div><div class="quiz-timer" data-exam-clock>${icon('clock')} --:--</div></div>
    <div class="progress" style="margin-bottom:20px"><div class="progress-bar" style="width:${Math.round(answeredCount / ex.questions.length * 100)}%"></div></div>
    <section class="question-card"><div class="question-meta"><span class="badge badge-muted">${esc(chapters.find(c => c.id === q.chapterId)?.titleSi || '')}</span><span class="tiny muted">${esc(difficultySi(q.difficulty))}</span></div><h2 class="question-title">${esc(q.question)}</h2>
      <div class="options-grid">${q.options.map((op, i) => `<button class="option-btn ${selected === i ? 'selected' : ''}" data-action="exam-answer" data-index="${i}"><span class="option-letter">${['A', 'B', 'C', 'D'][i]}</span><span class="grow">${esc(op)}</span>${selected === i ? icon('check') : ''}</button>`).join('')}</div>
      <div class="quiz-actions"><div class="row"><button class="btn btn-secondary" data-action="exam-prev" ${ex.current === 0 ? 'disabled' : ''}>${icon('left')} පෙර</button><button class="btn btn-secondary" data-action="exam-next" ${ex.current >= ex.questions.length - 1 ? 'disabled' : ''}>ඊළඟ ${icon('arrow')}</button></div><button class="btn btn-ghost" data-action="exam-flag">${icon('flag')} ${ex.flagged.includes(q.id) ? 'Flag අයින් කරන්න' : 'Review සඳහා Flag'}</button></div>
    </section></div>
    <aside class="stack"><div class="card"><h3>ප්‍රශ්න Navigation</h3><div class="legend-row"><span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--success)"></i> පිළිතුරු දුන්</span><span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--warning)"></i> Flagged</span></div><div class="palette">${ex.questions.map((pq, i) => `<button class="palette-btn ${ex.answers[pq.id] !== undefined ? 'answered' : ''} ${ex.flagged.includes(pq.id) ? 'flagged' : ''} ${ex.current === i ? 'current' : ''}" data-action="exam-jump" data-index="${i}" aria-label="ප්‍රශ්නය ${i + 1}">${i + 1}</button>`).join('')}</div><div class="hr"></div><p class="small muted">පිළිතුරු දුන්: ${answeredCount} · Flagged: ${ex.flagged.length} · නොදුන්: ${ex.questions.length - answeredCount}</p><button class="btn btn-primary btn-block" data-action="request-submit-exam">විභාගය Submit කරන්න</button><p class="tiny muted" style="margin-top:10px">Submit කිරීමට පෙර නිවැරදි පිළිතුරු හෝ explanations පෙන්වනු නොලැබේ.</p></div></aside>
  </div></div>`;
}

export function examResultView(ctx) {
  const { state, chapters } = ctx, r = state.lastExamResult;
  if (!r) return `<div class="card">${emptyState('exam', 'විභාග ප්‍රතිඵලයක් නැත', 'විභාගයක් සම්පූර්ණ කිරීමෙන් පසු විස්තර මෙහි පෙන්වයි.', 'Exam Setup', 'go-exam-setup')}</div>`;
  return `<div class="quiz-shell"><section class="result-hero"><span class="badge badge-green">${esc(r.reason === 'auto' ? 'කාලය අවසන් වී ස්වයංක්‍රීයව Submit විය' : 'විභාගය සමර්පණය විය')}</span><div class="score-big">${r.percentage}%</div><h2>${esc(r.name)}</h2><p class="muted">මුළු ප්‍රශ්න ${r.total} · නිවැරදි ${r.correct} · වැරදි ${r.incorrect} · නොපිළිතුරු ${r.unanswered} · ලකුණු ${r.marks}</p><div class="row" style="justify-content:center"><span class="badge badge-cyan">කාලය: ${fmtClock(r.timeTakenSec)}</span><span class="badge badge-gold">+25 Exam XP ඇතුළත්</span></div><div class="result-actions"><button class="btn btn-primary" data-action="retry-exam-weak">Retry Weak Topics</button><a class="btn btn-secondary" href="#/exam">නව විභාගයක්</a><a class="btn btn-ghost" href="#/dashboard">Dashboard</a></div></section>
  <div class="grid-2"><section class="card"><h3>පාඩම අනුව ප්‍රගතිය</h3><div class="table-wrap"><table><thead><tr><th>පාඩම</th><th>නිවැරදි</th><th>%</th></tr></thead><tbody>${Object.entries(r.byChapter || {}).map(([cid, st]) => `<tr><td>${esc(chapters.find(c => c.id === cid)?.titleSi || cid)}</td><td>${st.correct}/${st.total}</td><td>${st.total ? Math.round(st.correct / st.total * 100) : 0}%</td></tr>`).join('')}</tbody></table></div></section><section class="card"><h3>දිනය සහ සටහන්</h3><p class="small muted">${esc(fmtDate(r.date))}</p><p class="small">වැරදි පිළිතුරු ලබා දුන් ප්‍රශ්න Mistake Notebook එකට එක් කළේය. නිවැරදි පිළිතුරු දැන් පහත review එකෙන් බැලිය හැකිය.</p><a class="btn btn-secondary btn-sm" href="#/mistakes">Mistake Notebook</a></section></div>
  <section class="card" style="margin-top:22px"><h2>ප්‍රශ්න-ප්‍රශ්නයට Review</h2>${(r.review || []).map((rv, i) => `<div class="review-item"><span class="badge ${rv.isCorrect ? 'badge-green' : 'badge-muted'}">${i + 1}. ${rv.isCorrect ? 'නිවැරදි' : rv.selectedLabel ? 'වැරදි' : 'නොපිළිතුරු'}</span><h3 style="margin-top:10px">${esc(rv.question)}</h3><div class="compare-answers"><div class="answer-note">ඔබේ පිළිතුර: <strong>${esc(rv.selectedLabel || 'පිළිතුරක් දී නැත')}</strong></div><div class="answer-note">නිවැරදි පිළිතුර: <strong class="text-green">${esc(rv.correctLabel)}</strong></div></div><p class="small muted" style="margin-top:10px">${esc(rv.explanation)}</p></div>`).join('')}</section></div>`;
}
