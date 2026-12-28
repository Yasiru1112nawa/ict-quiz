import { daysAgoKey } from './storage.js';

export function chapterProgress(d, cid) {
  const c = d.chapterProgress[cid] || {};
  const done = [c.lessonCompleted, c.notesRead, c.flashcardsDone, c.quizCompleted, c.testCompleted].filter(Boolean).length;
  const percent = Math.round(done / 5 * 100);
  return { ...c, percent, status: percent === 100 ? 'completed' : (c.needsRevision ? 'revision' : (percent > 0 || c.lastVisited ? 'progress' : 'not_started')) };
}
export function chapterMastery(d, cid) {
  const s = d.stats.byChapter[cid]; return s && s.a ? Math.round(s.c / s.a * 100) : null;
}
export function computeWeakTopics(chapters, d) {
  const list = chapters.map(ch => {
    const s = d.stats.byChapter[ch.id] || { a: 0, c: 0 }; const pct = s.a ? Math.round(s.c / s.a * 100) : null;
    return { chapter: ch, attempts: s.a, correct: s.c, accuracy: pct, level: s.a < 5 ? 'insufficient' : pct >= 80 ? 'strong' : pct >= 60 ? 'developing' : 'weak' };
  });
  return list.sort((a, b) => {
    if (a.level === 'insufficient' && b.level !== 'insufficient') return 1;
    if (b.level === 'insufficient' && a.level !== 'insufficient') return -1;
    return (a.accuracy ?? 101) - (b.accuracy ?? 101);
  });
}
export function overallAccuracy(d) { return d.stats.attempts ? Math.round(d.stats.correct / d.stats.attempts * 100) : 0; }
export function chaptersCompletedCount(chapters, d) { return chapters.filter(c => chapterProgress(d, c.id).percent === 100).length; }
export function examReadiness(chapters, d) {
  const recent = d.examHistory.slice(-5);
  const examScore = recent.length ? recent.reduce((s, e) => s + e.percent, 0) / recent.length : 0;
  const coverage = chaptersCompletedCount(chapters, d) / Math.max(1, chapters.length) * 100;
  const accuracy = overallAccuracy(d);
  let activeDays = 0; for (let i = 0; i < 7; i++) if ((d.activity[daysAgoKey(i)]?.answered || 0) > 0) activeDays++;
  const score = Math.round(examScore * .35 + coverage * .25 + accuracy * .25 + (activeDays / 7 * 100) * .15);
  return { score: Math.min(100, score), examScore: Math.round(examScore), coverage: Math.round(coverage), accuracy, consistency: Math.round(activeDays / 7 * 100) };
}
export function filterByRange(records, range) {
  if (range === 'all') return records;
  const days = range === '7' ? 7 : 30, cutoff = Date.now() - days * 86400000;
  return records.filter(r => new Date(r.date || r.createdAt || 0).getTime() >= cutoff);
}
