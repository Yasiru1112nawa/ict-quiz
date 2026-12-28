const PREFIX = 'ictArena';
const KEYS = {
  profiles: 'ictArenaProfiles',
  active: 'ictArenaActiveProfile',
  dataPrefix: 'ictArenaData:',
  session: 'ictArenaActiveSession',
  customQuestions: 'ictArenaCustomQuestions',
  deletedQuestions: 'ictArenaDeletedQuestions',
  customChapters: 'ictArenaCustomChapters',
  customLessons: 'ictArenaCustomLessons',
  customFlashcards: 'ictArenaCustomFlashcards'
};

function safeReadRaw(key) {
  try { return localStorage.getItem(key); } catch (e) { console.warn('Storage unavailable', e); return null; }
}
function safeWriteRaw(key, value) {
  try { localStorage.setItem(key, value); return true; } catch (e) { console.warn('Storage write failed', e); return false; }
}
function read(key, fallback = null) {
  const raw = safeReadRaw(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch (e) { return fallback; }
}
function write(key, value) { return safeWriteRaw(key, JSON.stringify(value)); }

export const Storage = {
  KEYS, read, write,
  getProfiles() { return read(KEYS.profiles, null); },
  saveProfiles(profiles) { write(KEYS.profiles, profiles); },
  getActiveProfileId() { return safeReadRaw(KEYS.active); },
  setActiveProfileId(id) { id ? safeWriteRaw(KEYS.active, id) : localStorage.removeItem(KEYS.active); },
  getData(profileId) { return profileId ? read(KEYS.dataPrefix + profileId, null) : null; },
  saveData(profileId, data) { return write(KEYS.dataPrefix + profileId, data); },
  removeData(profileId) { try { localStorage.removeItem(KEYS.dataPrefix + profileId); } catch {} },
  getSession(profileId) { const s = read(KEYS.session, null); return s && s.profileId === profileId ? s.session : null; },
  saveSession(profileId, session) { write(KEYS.session, session ? { profileId, session } : null); },
  clearSession(profileId) { const s = read(KEYS.session, null); if (!s || s.profileId === profileId) { try { localStorage.removeItem(KEYS.session); } catch {} } },
  getCustom(keyName, fallback) { return read(KEYS[keyName], fallback); },
  setCustom(keyName, value) { write(KEYS[keyName], value); },
  validateBackup(obj) {
    if (!obj || typeof obj !== 'object') return { ok: false, message: 'Invalid JSON structure.' };
    if (obj.type !== 'ict-quiz-arena-backup' || !Array.isArray(obj.profiles) || typeof obj.dataByProfile !== 'object') {
      return { ok: false, message: 'Backup format හෝ version එක වලංගු නොවේ.' };
    }
    for (const p of obj.profiles) {
      if (!p || typeof p.id !== 'string' || typeof p.name !== 'string') return { ok: false, message: 'Profile record එකක් අවලංගුය.' };
      const d = obj.dataByProfile[p.id];
      if (!d || typeof d !== 'object' || typeof d.xp !== 'number' || !Array.isArray(d.quizHistory)) return { ok: false, message: 'Profile data වලංගු නොවේ.' };
    }
    return { ok: true };
  },
  exportBackup(profiles, dataByProfile) {
    return { type: 'ict-quiz-arena-backup', version: 1, exportedAt: new Date().toISOString(), profiles, dataByProfile, custom: {
      questions: this.getCustom('customQuestions', []), chapters: this.getCustom('customChapters', []),
      lessons: this.getCustom('customLessons', []), flashcards: this.getCustom('customFlashcards', [])
    } };
  }
};

export function localDateKey(date = new Date()) {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
export function daysAgoKey(n) {
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return localDateKey(d);
}
export function escapeHTML(value = '') {
  return String(value).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
}
export function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
