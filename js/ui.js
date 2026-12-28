import { escapeHTML } from './storage.js';
export const esc = escapeHTML;
export function icon(name, cls = '') { return `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${esc(name)}"></use></svg>`; }
export function avatarClass(avatar = 'avatar_1', small = false) { return `avatar avatar-${esc(String(avatar).split('_').pop())} ${small ? 'avatar-sm' : ''}`; }
export function initials(name = '') { return name.trim().split(/\s+/).slice(0, 2).map(w => w[0] || 'I').join('').toUpperCase(); }
export function fmtClock(sec) { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; }
export function fmtDate(iso) { try { return new Intl.DateTimeFormat('si-LK', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(iso)); } catch { return String(iso).slice(0, 10); } }
export function difficultySi(diff) { return ({ beginner: 'Beginner · ආරම්භක', intermediate: 'Intermediate · මධ්‍යම', advanced: 'Advanced · උසස්', mixed: 'Mixed · සියල්ල' })[diff] || diff; }
export function statusInfo(status) { return ({ completed: ['සම්පූර්ණයි', 'badge-green'], progress: ['කරගෙන යනවා', 'badge'], revision: ['නැවත පුනරාවර්තනය', 'badge-gold'], not_started: ['ආරම්භ කර නැත', 'badge-muted'] })[status] || ['ආරම්භ කර නැත', 'badge-muted']; }
export function chapterOptions(chapters, selected = 'all', allLabel = 'සියලුම පාඩම්') {
  return `<option value="all" ${selected === 'all' ? 'selected' : ''}>${esc(allLabel)}</option>` + chapters.map(c => `<option value="${esc(c.id)}" ${selected === c.id ? 'selected' : ''}>${esc(c.number)}. ${esc(c.titleSi || c.title)}</option>`).join('');
}
export function difficultyOptions(selected = 'mixed', allLabel = 'සියලුම මට්ටම් (Mixed)') {
  return `<option value="mixed" ${selected === 'mixed' ? 'selected' : ''}>${esc(allLabel)}</option>` + ['beginner', 'intermediate', 'advanced'].map(v => `<option value="${v}" ${selected === v ? 'selected' : ''}>${difficultySi(v)}</option>`).join('');
}
export function emptyState(iconName, title, text, actionLabel = '', action = '') {
  return `<div class="empty"><div class="empty-orb">${icon(iconName)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${actionLabel ? `<button class="btn btn-primary" data-action="${esc(action)}">${icon('bolt')} ${esc(actionLabel)}</button>` : ''}</div>`;
}
