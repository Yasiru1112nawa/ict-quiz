import { shuffle } from './quiz.js';

export function createExamSession(config, pool) {
  const chosen = shuffle(pool).slice(0, Math.max(1, Math.min(Number(config.count), pool.length)));
  return {
    id: 'exam_' + Date.now().toString(36), name: config.name || 'ICT Practice Exam', chapterId: config.chapterId || 'all',
    difficulty: config.difficulty || 'mixed', questions: chosen, answers: {}, flagged: [], current: 0,
    startedAt: Date.now(), durationSec: Number(config.durationMin || 15) * 60, deadline: Date.now() + Number(config.durationMin || 15) * 60 * 1000, submitted: false
  };
}
export function summarizeExam(exam) {
  let correct = 0, incorrect = 0, unanswered = 0;
  const byChapter = {};
  for (const q of exam.questions) {
    const selected = exam.answers[q.id]; const ch = byChapter[q.chapterId] || { total: 0, correct: 0 };
    ch.total++;
    if (selected === undefined) unanswered++;
    else if (selected === q.correctAnswer) { correct++; ch.correct++; }
    else incorrect++;
    byChapter[q.chapterId] = ch;
  }
  const total = exam.questions.length;
  return { total, correct, incorrect, unanswered, marks: correct, percentage: total ? Math.round(correct / total * 100) : 0, byChapter, timeTakenSec: Math.min(exam.durationSec, Math.max(0, Math.round((Date.now() - exam.startedAt) / 1000))) };
}
