import { dashboardView, chaptersView, lessonView, flashcardsView, revisionView } from './views-study.js';
import { quizSetupView, activePracticeView, quizResultView, dailyView, examSetupView, activeExamView, examResultView } from './views-assess.js';
import { mistakesView, weakView, analyticsView, achievementsView, leaderboardView, settingsView } from './views-tools.js';

import { toolsView } from './tools-view.js';

export function renderMainView(route, ctx) {
  switch (route) {
    case 'tools': return toolsView(ctx);
    case 'dashboard': return dashboardView(ctx);
    case 'chapters': return chaptersView(ctx);
    case 'lesson': return lessonView(ctx);
    case 'revision': return revisionView(ctx);
    case 'flashcards': return flashcardsView(ctx);
    case 'quiz': return ctx.state.session ? activePracticeView(ctx) : quizSetupView(ctx);
    case 'quiz-result': return quizResultView(ctx);
    case 'daily': return dailyView(ctx);
    case 'exam': return ctx.d.activeExam ? activeExamView(ctx) : examSetupView(ctx);
    case 'exam-result': return examResultView(ctx);
    case 'mistakes': return mistakesView(ctx);
    case 'weak': return weakView(ctx);
    case 'analytics': return analyticsView(ctx);
    case 'achievements': return achievementsView(ctx);
    case 'leaderboard': return leaderboardView(ctx);
    case 'settings': return settingsView(ctx);
    default: return dashboardView(ctx);
  }
}
