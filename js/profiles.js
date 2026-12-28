import { localDateKey } from './storage.js';

export function createDefaultProfiles() {
  const now = new Date().toISOString();
  return [
    { id: 'student_001', name: 'Second Shy Student', nameSi: 'Second Shy සිසුවා', mode: 'second_shy', avatar: 'avatar_1', xp: 0, level: 1, currentStreak: 0, bestStreak: 0, createdAt: now },
    { id: 'student_002', name: 'A/L 2027 Student', nameSi: 'A/L 2027 සිසුවා', mode: '2027', avatar: 'avatar_2', xp: 0, level: 1, currentStreak: 0, bestStreak: 0, createdAt: now }
  ];
}
export function createProfile(name, mode, avatar = 'avatar_1') {
  return { id: 'student_' + Date.now().toString(36), name: name.trim(), mode, avatar, createdAt: new Date().toISOString() };
}
export function createProfileData(mode = '2027') {
  const settings = { language: 'si', theme: 'dark', sound: true, animations: true, dailyGoal: 15, difficulty: 'mixed', count: 10, mode };
  return {
    version: 1, xp: 0, currentStreak: 0, bestStreak: 0, lastActivityDate: null, activity: {},
    quizHistory: [], examHistory: [], mistakes: {}, chapterProgress: {}, flashcards: {}, achievements: {},
    daily: { date: localDateKey(), completed: false }, stats: { attempts: 0, correct: 0, incorrect: 0, byChapter: {}, byTopic: {}, masteredCount: 0 },
    settings, lastLesson: 'chapter_01', rewards: [], structured: {}, activeExam: null
  };
}
export function getLevelInfo(xp = 0) {
  const base = [
    { level: 1, name: 'Beginner', nameSi: 'ආරම්භකයා', xp: 0 },
    { level: 2, name: 'Explorer', nameSi: 'සොයාගන්නා', xp: 100 },
    { level: 3, name: 'Learner', nameSi: 'ශික්ෂක', xp: 250 },
    { level: 4, name: 'Challenger', nameSi: 'අභ්‍යෝගකරු', xp: 500 },
    { level: 5, name: 'Expert', nameSi: 'විශේෂඥ', xp: 1000 },
    { level: 6, name: 'ICT Master', nameSi: 'ICT Master', xp: 2000 }
  ];
  let extra = 7, nextThreshold = 3000;
  while (xp >= nextThreshold) { base.push({ level: extra, name: `Grand Master ${extra - 6}`, nameSi: `Master ${extra}`, xp: nextThreshold }); extra++; nextThreshold += 1000; }
  let current = base[0], next = base[1];
  for (let i = 0; i < base.length; i++) { if (xp >= base[i].xp) { current = base[i]; next = base[i + 1] || { xp: current.xp + 1000, level: current.level + 1, name: 'Master', nameSi: 'Master' }; } }
  const span = next.xp - current.xp;
  return { ...current, next, remaining: Math.max(0, next.xp - xp), percent: Math.min(100, Math.max(0, Math.round(((xp - current.xp) / span) * 100))) };
}
export function syncProfileFromData(profile, data) {
  const li = getLevelInfo(data.xp);
  profile.xp = data.xp; profile.level = li.level; profile.currentStreak = data.currentStreak; profile.bestStreak = data.bestStreak;
  profile.nameSi = profile.nameSi || profile.name;
}
