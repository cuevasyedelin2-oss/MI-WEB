import { UserProfile } from '../types';

const STORAGE_KEY = 'api_studio_user_profile_v1';

export function getTodayKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeUpdatedStreak(profile: UserProfile): {
  streakDays: number;
  lastActiveDate: string;
} {
  const today = getTodayKey();
  const prev = profile.lastActiveDate;
  const currentStreak = profile.streakDays ?? 0;

  if (prev === today) {
    return { streakDays: Math.max(1, currentStreak), lastActiveDate: today };
  }

  if (prev) {
    const prevDate = new Date(`${prev}T00:00:00`);
    const todayDate = new Date(`${today}T00:00:00`);
    const diffDays = Math.round(
      (todayDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24),
    );
    if (diffDays === 1) {
      return { streakDays: currentStreak + 1, lastActiveDate: today };
    }
  }

  return { streakDays: 1, lastActiveDate: today };
}

export function loadUserProfile(): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile & {
      darkDefaultApplied?: boolean;
      blueDarkApplied?: boolean;
    };
    if (!parsed || typeof parsed.name !== 'string') return null;
    const theme: 'light' | 'dark' = !parsed.blueDarkApplied
      ? 'dark'
      : parsed.theme === 'light'
        ? 'light'
        : 'dark';
    return {
      ...parsed,
      favoriteLanguageIds: Array.isArray(parsed.favoriteLanguageIds)
        ? parsed.favoriteLanguageIds
        : [],
      notesByLanguage: parsed.notesByLanguage || {},
      cachedLessons: parsed.cachedLessons || {},
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
      theme,
      ...(parsed.blueDarkApplied ? {} : { darkDefaultApplied: true, blueDarkApplied: true }),
    } as UserProfile;
  } catch {
    return null;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...profile, darkDefaultApplied: true, blueDarkApplied: true }),
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearUserProfile(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function createInitialProfile(name: string, email: string): UserProfile {
  return {
    name: name.trim() || 'Estudiante',
    email: email.trim(),
    createdAt: new Date().toISOString(),
    hasCompletedOnboarding: false,
    experienceLevel: 'Principiante',
    selectedLanguageId: 'python',
    onboardingAnswers: [],
    recommendation: null,
    totalQuestionsAnswered: 0,
    totalCorrectAnswers: 0,
    completedLessons: {},
    examHistory: [],
    favoriteLanguageIds: [],
    notesByLanguage: {},
    cachedLessons: {},
    streakDays: 1,
    lastActiveDate: getTodayKey(),
    theme: 'dark',
  };
}
