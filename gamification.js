import { localDateKey, daysAgoKey } from './storage.js';
import { getLevelInfo } from './profiles.js';

export const XP_RULES = { correct: 10, quiz: 20, daily: 30, chapter: 50, exam: 25, master: 5, lesson: 15 };
export const BADGES = [
  { id: 'first_step', name: 'First Step', nameSi: 'පළමු පියවර', desc: 'පළමු ප්‍රශ්නාවලිය සම්පූර්ණ කරන්න', descEn: 'Complete your first quiz', icon: 'bolt', check: (d) => d.quizHistory.some(q => q.completed !== false) },
  { id: 'perfect', name: 'Perfect Score', nameSi: 'සම්පූර්ණ ලකුණු', desc: '100% නිරවද්‍යතාවයකින් ප්‍රශ්නාවලියක් සම්පූර්ණ කරන්න', descEn: 'Finish a quiz with 100% accuracy', icon: 'target', check: (d) => d.quizHistory.some(q => q.percent === 100 && q.total >= 1 && q.completed !== false) },
  { id: 'explorer', name: 'Quiz Explorer', nameSi: 'Quiz Explorer', desc: 'ප්‍රශ්නාවලි 5ක් සම්පූර්ණ කරන්න', descEn: 'Complete five quizzes', icon: 'target', check: (d) => d.quizHistory.filter(q => q.completed !== false).length >= 5 },
  { id: 'streak7', name: 'Seven-Day Streak', nameSi: 'දින 7ක Streak', desc: 'අඛණ්ඩව දින 7ක් ඉගෙන ගන්න', descEn: 'Study seven consecutive days', icon: 'flame', check: (d) => d.currentStreak >= 7 || d.bestStreak >= 7 },
  { id: 'champion', name: 'Chapter Champion', nameSi: 'Chapter Champion', desc: 'පාඩම් අද්‍යායනයක අධ්‍යායනය සම්පූර්ණ කරන්න', descEn: 'Complete a chapter', icon: 'layers', check: (d) => Object.values(d.chapterProgress).some(c => c.completed) },
  { id: 'daily_hero', name: 'Daily Hero', nameSi: 'Daily Hero', desc: 'අද දිනයේ Daily Challenge එක සම්පූර්ණ කරන්න', descEn: 'Complete a daily challenge', icon: 'sun', check: (d) => Object.values(d.dailyHistory || {}).some(Boolean) || (d.daily && d.daily.completed) },
  { id: 'exam_ready', name: 'Exam Ready', nameSi: 'Exam Ready', desc: 'Mock exams 5ක් සම්පූර්ණ කරන්න', descEn: 'Complete five mock exams', icon: 'exam', check: (d) => d.examHistory.length >= 5 },
  { id: 'mistake_master', name: 'Mistake Master', nameSi: 'Mistake Master', desc: 'කලින් වැරදි ප්‍රශ්න 10ක් නිවැරදි කරන්න', descEn: 'Correct ten previously incorrect questions', icon: 'refresh', check: (d) => d.stats.masteredCount >= 10 },
  { id: 'xp_hunter', name: 'XP Hunter', nameSi: 'XP Hunter', desc: 'මුළු XP 1,000ක් රැස් කරන්න', descEn: 'Earn 1,000 XP', icon: 'trophy', check: (d) => d.xp >= 1000 },
  { id: 'ict_master', name: 'ICT Master', nameSi: 'ICT Master', desc: 'Level 6 (ICT Master) හට ළඟා වන්න', descEn: 'Reach Level 6', icon: 'shield', check: (d) => getLevelInfo(d.xp).level >= 6 }
];

export function touchActivity(d, xpDelta = 0, answeredDelta = 0) {
  const today = localDateKey(), yesterday = daysAgoKey(1);
  if (d.lastActivityDate !== today) {
    d.currentStreak = d.lastActivityDate === yesterday ? (d.currentStreak || 0) + 1 : 1;
    d.lastActivityDate = today;
    d.bestStreak = Math.max(d.bestStreak || 0, d.currentStreak);
  }
  d.activity[today] = d.activity[today] || { xp: 0, answered: 0, completed: true };
  d.activity[today].xp += xpDelta; d.activity[today].answered += answeredDelta;
}
export function addXP(d, amount) {
  const oldLevel = getLevelInfo(d.xp).level;
  d.xp += amount;
  touchActivity(d, amount, 0);
  return getLevelInfo(d.xp).level > oldLevel;
}
export function checkAchievements(d) {
  const unlocked = [];
  for (const b of BADGES) {
    if (!d.achievements[b.id] && b.check(d)) { d.achievements[b.id] = new Date().toISOString(); unlocked.push(b); }
  }
  return unlocked;
}
export function weeklyXP(d) {
  let sum = 0;
  for (let i = 0; i < 7; i++) { const k = daysAgoKey(i); sum += d.activity[k]?.xp || 0; }
  return sum;
}
