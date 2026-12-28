const dictionary = {
  en: {
    tools: 'ICT Tools', dashboard: 'Dashboard', chapters: 'Study Chapters', quiz: 'Quick Quiz', daily: 'Daily Challenge', exam: 'Exam Mode', flashcards: 'Flashcards',
    mistakes: 'Mistake Notebook', weak: 'Weak Topics', analytics: 'Progress Analytics', achievements: 'Achievements', leaderboard: 'Leaderboard',
    settings: 'Settings', switchProfile: 'Switch Profile', continueLearning: 'Continue Learning', startQuiz: 'Start Quiz', correct: 'Correct!',
    incorrect: 'Not quite!', next: 'Next Question', finish: 'Finish Quiz', exit: 'Exit Quiz', save: 'Save Settings', search: 'Search',
    welcome: 'Welcome back', learnTagline: 'Learn. Practice. Level Up.', dailyGoal: 'Daily Goal', level: 'Level', accuracy: 'Accuracy',
    questionsAnswered: 'Questions Answered', chaptersCompleted: 'Chapters Completed', weakestChapter: 'Weakest Chapter', recentResults: 'Recent Quiz Results',
    noData: 'Not enough data yet', mastery: 'Mastery', points: 'XP'
  },
  si: {
    tools: 'ICT මෙවලම්', dashboard: 'ප්‍රධාන පුවරුව', chapters: 'පාඩම් අධ්‍යයනය', quiz: 'Quick Quiz', daily: 'දෛනික අභ්‍යෝගය', exam: 'විභාග මාදිලිය', flashcards: 'Flashcards',
    mistakes: 'වැරදි සටහන් පොත', weak: 'දුර්වල මාතෘකා', analytics: 'ප්‍රගති විශ්ලේෂණය', achievements: 'කීර්ති සහ ලාංඡන', leaderboard: 'ප්‍රගති ලේඛනය',
    settings: 'සැකසුම්', switchProfile: 'Profile මාරු කරන්න', continueLearning: 'ඉගෙනීම දිගටම කරන්න', startQuiz: 'ප්‍රශ්නාවලිය ආරම්භ කරන්න', correct: 'නිවැරදියි!',
    incorrect: 'මීට අමතරව බලන්න!', next: 'ඊළඟ ප්‍රශ්නය', finish: 'ප්‍රශ්නාවලිය අවසන්', exit: 'පිටවෙන්න', save: 'සැකසුම් සුරකින්න', search: 'සොයන්න',
    welcome: 'නැවතත් සාදරයෙන් පිළිගනිමු', learnTagline: 'Learn. Practice. Level Up.', dailyGoal: 'දෛනික ඉලක්කම', level: 'මට්ටම', accuracy: 'නිවැරදි බව',
    questionsAnswered: 'පිළිතුරු දුන් ප්‍රශ්න', chaptersCompleted: 'සම්පූර්ණ පාඩම්', weakestChapter: 'වඩාත් දුර්වල පාඩම', recentResults: 'මෑත ප්‍රශ්නාවලි ප්‍රතිඵල',
    noData: 'තවම ප්‍රමාණවත් දත්ත නැත', mastery: 'ප්‍රගති මට්ටම', points: 'XP'
  }
};
export function createTranslator(lang = 'si') {
  return function t(key) {
    if (lang === 'bi') return `${dictionary.si[key] || key} · ${dictionary.en[key] || key}`;
    return (dictionary[lang] && dictionary[lang][key]) || dictionary.en[key] || key;
  };
}
export function pick(lang, si, en) {
  if (lang === 'en') return en || si;
  if (lang === 'bi') return si && en && si !== en ? `${si} / ${en}` : (si || en);
  return si || en;
}
