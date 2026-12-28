export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function seededShuffle(arr, seedText) {
  let seed = 0; for (const ch of seedText) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { seed = (seed * 1664525 + 1013904223) >>> 0; const j = seed % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function prepareQuestions(pool) {
  return pool.map(q => {
    const order = shuffle(q.options.map((_, i) => i));
    return { ...q, originalOptions: q.options.slice(), options: order.map(i => q.options[i]), correctAnswer: order.indexOf(q.correctAnswer) };
  });
}
export function createPracticeSession({ pool, mode = 'quick', chapterId = 'all', difficulty = 'mixed', count = 10, timed = false, test = false, ids = null, dailyDate = null }) {
  let list = pool.filter(q => (chapterId === 'all' || q.chapterId === chapterId) && (difficulty === 'mixed' || q.difficulty === difficulty));
  if (ids) list = pool.filter(q => ids.includes(q.id));
  if (!ids) list = shuffle(list).slice(0, Math.max(1, Number(count)));
  const questions = prepareQuestions(list);
  return {
    id: 'quiz_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), mode, chapterId, difficulty, test,
    questions, answers: {}, current: 0, lives: mode === 'survival' ? 3 : null, xpEarned: 0, dailyDate,
    startedAt: Date.now(), deadline: timed || mode === 'speed' ? Date.now() + questions.length * (mode === 'speed' ? 15000 : 45000) : null, finished: false
  };
}
export function answerCurrent(session, optionIndex) {
  if (session.answers[session.current] !== undefined || session.finished) return null;
  const q = session.questions[session.current];
  if (!q || optionIndex < 0 || optionIndex >= q.options.length) return null;
  const correct = optionIndex === q.correctAnswer;
  session.answers[session.current] = { selected: optionIndex, correct };
  if (correct) session.xpEarned += 10; else if (session.mode === 'survival') session.lives = Math.max(0, session.lives - 1);
  return { q, selected: optionIndex, correct };
}
export function summarizeSession(session) {
  const total = session.questions.length;
  let correct = 0;
  Object.values(session.answers).forEach(a => { if (a.correct) correct++; });
  const incorrect = Object.keys(session.answers).length - correct;
  return { total, correct, incorrect, unanswered: total - correct - incorrect, percent: total ? Math.round(correct / total * 100) : 0 };
}
export function filterQuestionBank(questions, filters, d) {
  return questions.filter(q => {
    if (filters.chapterId && filters.chapterId !== 'all' && q.chapterId !== filters.chapterId) return false;
    if (filters.difficulty && filters.difficulty !== 'mixed' && q.difficulty !== filters.difficulty) return false;
    if (filters.type && filters.type !== 'all' && q.type !== filters.type) return false;
    const attempted = d.quizHistory.some(h => (h.questionIds || []).includes(q.id)) || d.examHistory.some(h => (h.questionIds || []).includes(q.id));
    const wrong = Boolean(d.mistakes[q.id] && !d.mistakes[q.id].mastered);
    if (filters.status === 'attempted' && !attempted) return false;
    if (filters.status === 'unattempted' && attempted) return false;
    if (filters.status === 'incorrect' && !wrong) return false;
    return true;
  });
}
