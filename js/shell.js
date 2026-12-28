import { esc, icon, avatarClass, initials } from './ui.js';
import { getLevelInfo } from './profiles.js';
import { localDateKey } from './storage.js';

const navItems = [
  ['dashboard', 'grid'], ['chapters', 'layers'], ['quiz', 'bolt'], ['daily', 'sun'], ['exam', 'exam'], ['flashcards', 'cards'],
  ['mistakes', 'book'], ['weak', 'target'], ['analytics', 'chart'], ['achievements', 'trophy'], ['leaderboard', 'users'], ['tools', 'bolt'], ['settings', 'settings']
];
export function welcomeHTML(profiles, dataByProfile, selectedLang = 'si') {
  const si = selectedLang !== 'en';
  return `<div class="welcome">
    <section class="welcome-brand">
      <div class="brand-lockup"><div class="logo-mark">${icon('bolt')}</div><div><div class="brand-name">ICT Quiz Arena</div><div class="tagline-mini">Learn. Practice. Level Up.</div></div></div>
      <div class="hero-copy"><div class="eyebrow">G.C.E. A/L ICT · Sri Lanka</div><h1>Learn <span>Sinhala.</span><span>Think ICT.</span><span>Level Up.</span></h1><p>${si ? 'සිංහලෙන් පහසුවෙන් අවබෝධ කරගෙන, English technical terms වලින් විශ්වාසයෙන් ප්‍රශ්න විසඳන්න. ඔබේම වේගයෙන්, ඔබේම ඉගෙනීමේ මාර්ගයෙන්.' : 'Master ICT in Sinhala while keeping essential English technical terms clear. Learn at your own pace, your way.'}</p></div>
      <div>
        <div class="hero-stats"><div class="hero-stat"><strong>15</strong><span>ICT Chapters</span></div><div class="hero-stat"><strong>60+</strong><span>Original MCQs</span></div><div class="hero-stat"><strong>සිංහල</strong><span>Sinhala Medium</span></div></div>
        <div class="welcome-orbit" aria-hidden="true"><div class="orbit-ring"></div><div class="orbit-dot"></div><div class="orbit-card oc-1">+10 XP · Correct!</div><div class="orbit-card oc-2">Number Systems · 80%</div><div class="orbit-card oc-3">Daily Streak</div></div>
      </div>
    </section>
    <section class="welcome-panel">
      <div class="welcome-top"><span class="badge badge-cyan">${si ? 'ඔබේ දෛනික ICT ක්‍රීඩාංගනය' : 'Your personal ICT arena'}</span><div class="row"><button class="icon-btn" data-action="welcome-lang" data-lang="si" title="සිංහල" aria-label="සිංහල භාෂාවට මාරු වන්න">සිං</button><button class="icon-btn" data-action="welcome-lang" data-lang="en" title="English" aria-label="Switch to English">EN</button></div></div>
      <div class="section-head"><div><h2>${si ? 'ඔබේ සිසු Profile එක තෝරන්න' : 'Select your student profile'}</h2><p>${si ? 'ප්‍රගතිය, ප්‍රශ්න, වැරදි සහ XP වෙන වෙනම මෙම බ්‍රව්සරයේම සුරකිනු ලැබේ.' : 'Progress, mistakes and XP are stored separately in this browser.'}</p></div></div>
      <div class="profile-select-list">
        ${profiles.map(p => { const d = dataByProfile[p.id]; const modeSi = p.mode === 'second_shy' ? 'A/L ICT Second Shy · පුනරාවර්තනය' : 'A/L ICT 2027 · මූලිකයේ සිට ඉගෙනීම'; return `<article class="profile-choice">
          <div class="${avatarClass(p.avatar)}">${esc(initials(p.name))}</div>
          <div><h3>${esc(p.name)}</h3><div class="muted small">${esc(modeSi)}</div><div class="profile-stats-mini"><span class="badge">Level ${getLevelInfo(d.xp).level}</span><span class="badge badge-muted">${d.xp} XP</span><span class="badge badge-gold">${d.currentStreak || 0} day streak</span><span class="badge badge-muted">${d.quizHistory.length} quizzes</span></div></div>
          <div class="stack" style="gap:8px"><button class="btn btn-primary" data-action="select-profile" data-id="${esc(p.id)}">${si ? 'ආරම්භ කරන්න' : 'Continue'} ${icon('arrow')}</button><button class="btn btn-secondary btn-sm" data-action="edit-profile" data-id="${esc(p.id)}">${icon('edit')} ${si ? 'සංස්කරණය' : 'Edit'}</button></div>
        </article>`; }).join('')}
      </div>
      <div class="row" style="margin-top:20px"><button class="btn btn-secondary btn-lg" data-action="new-profile">${icon('plus')} ${si ? 'නව Profile එකක් සාදන්න' : 'Create new profile'}</button></div>
      <div class="local-note">${icon('shield')}<div><strong>${si ? 'Local browser profiles' : 'Browser-local profiles'}</strong><br>${si ? 'මේවා ආරක්ෂිත පරිශීලක ගිණුම් නොවේ. ප්‍රගතිය මෙම බ්‍රව්සරයේ පමණක් රැකේ; වෙනත් උපාංගයකට ස්වයංක්‍රීයව සම්බන්ධ වන්නේ නැත. Settings එකෙන් backup ගත හැකිය.' : 'These are not secure accounts. Progress stays in this browser and does not automatically sync to other devices.'}</div></div>
    </section></div>`;
}
export function sidebarHTML(profile, d, route, t, modalDot = false) {
  return `<div class="sidebar-brand"><div class="logo-mark">${icon('bolt')}</div><div><div class="brand-name">ICT Quiz Arena</div><div class="tagline-mini">Learn · Practice</div></div></div>
    <nav class="side-nav">${navItems.map(([r, ic]) => `<a class="nav-item ${route === r || (route === 'lesson' && r === 'chapters') ? 'active' : ''}" href="#/${r}" data-nav="${r}">${icon(ic)}<span>${esc(t(r))}</span>${r === 'daily' && (!d.daily || d.daily.date !== localDateKey() || !d.daily.completed) ? '<span class="badge-dot" title="අද දිනයේ challenge එක ඉතිරියි"></span>' : ''}</a>`).join('')}
    <button class="nav-item" data-action="switch-profile">${icon('switch')}<span>${esc(t('switchProfile'))}</span></button></nav>
    <div class="side-bottom"><div class="mini-profile"><div class="${avatarClass(profile.avatar, true)}">${esc(initials(profile.name))}</div><div class="grow" style="overflow:hidden"><div style="font-weight:600;font-size:.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(profile.name)}</div><div class="tiny muted">${profile.mode === 'second_shy' ? 'Second Shy Mode' : 'A/L 2027 Mode'}</div></div></div></div>`;
}
export function topbarHTML(profile, d, route, t, openExam = false) {
  const labels = { tools: t('tools'), dashboard: t('dashboard'), chapters: t('chapters'), lesson: t('chapters'), quiz: t('quiz'), daily: t('daily'), exam: t('exam'), flashcards: t('flashcards'), mistakes: t('mistakes'), weak: t('weak'), analytics: t('analytics'), achievements: t('achievements'), leaderboard: t('leaderboard'), settings: t('settings'), revision: d.settings.language === 'en' ? 'Second Shy Revision Hub' : 'Second Shy පුනරාවර්තන මධ්‍යස්ථානය', 'quiz-result': d.settings.language === 'en' ? 'Quiz Results' : 'ප්‍රශ්නාවලි ප්‍රතිඵලය', 'exam-result': d.settings.language === 'en' ? 'Exam Results' : 'විභාග ප්‍රතිඵලය' };
  const lang = d.settings.language || 'si';
  return `<div class="topbar-left"><button class="icon-btn menu-toggle" data-action="toggle-sidebar" aria-label="Menu">${icon('menu')}</button><div class="crumb-title">${esc(labels[route] || t('dashboard'))}</div>${openExam ? `<span class="badge badge-gold">${icon('clock')} විභාගයක් ක්‍රියාත්මකයි</span>` : ''}</div>
    <div class="topbar-right"><div class="xp-chip streak-chip">${icon('flame')}<span>${d.currentStreak || 0}</span></div><div class="xp-chip" title="Total XP">${icon('bolt')}<span>${d.xp}</span><span class="label-hide">XP</span></div><button class="icon-btn" data-action="quick-lang" aria-label="Language">${lang === 'en' ? 'සිං' : 'EN'}</button><button class="icon-btn" data-action="quick-theme" aria-label="${lang === 'en' ? 'Toggle theme' : 'පසුබිම් වර්ණය වෙනස් කරන්න'}">${icon(d.settings.theme === 'light' ? 'moon' : 'sun')}</button><a class="avatar ${avatarClass(profile.avatar, true).replace('avatar ', '')}" href="#/settings" aria-label="Settings">${esc(initials(profile.name))}</a></div>`;
}
export function mobileNavHTML(route, t) {
  const items = [['dashboard', 'grid'], ['chapters', 'layers'], ['quiz', 'bolt'], ['flashcards', 'cards']];
  return items.map(([r, ic]) => `<a class="mobile-nav-btn ${route === r ? 'active' : ''}" href="#/${r}">${icon(ic)}<span>${esc(t(r))}</span></a>`).join('') + `<button class="mobile-nav-btn" data-action="toggle-sidebar">${icon('menu')}<span>Menu</span></button>`;
}
