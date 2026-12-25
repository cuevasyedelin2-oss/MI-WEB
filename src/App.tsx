import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Moon, Snowflake, Sun, WifiOff } from 'lucide-react';
import { AppHeader } from './components/AppHeader';
import { ChristmasWheel, type WheelRewardMeta } from './components/ChristmasWheel';
import { SnowOverlay } from './components/SnowOverlay';
import { ExamArena } from './components/ExamArena';
import { LanguageCatalog } from './components/LanguageCatalog';
import { LeaderboardView } from './components/LeaderboardView';
import { LessonStudio } from './components/LessonStudio';
import { ModelStudio } from './components/ModelStudio';
import { OnboardingInterview } from './components/OnboardingInterview';
import { OnlineRequiredGate } from './components/OnlineRequiredGate';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RankUnlockModal } from './components/RankUnlockModal';
import { WelcomeScreen } from './components/WelcomeScreen';
import { findLanguageById } from './data/languages';
import { getRankByQuestions } from './data/ranks';
import { auth, syncUserLeaderboardEntry } from './lib/firebase';
import { useOnlineStatus } from './lib/useOnlineStatus';
import {
  clearUserProfile,
  computeUpdatedStreak,
  createInitialProfile,
  loadUserProfile,
  saveUserProfile,
} from './lib/storage';
import {
  AppView,
  DifficultyLevel,
  LessonContent,
  Model3DBlueprint,
  OnboardingAnswer,
  OnboardingRecommendation,
  RankTier,
  UserProfile,
  WheelPrize,
  WheelSpinHistoryItem,
} from './types';

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(() => loadUserProfile());
  const [currentView, setCurrentView] = useState<AppView>(() => {
    const existing = loadUserProfile();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const billing = params.get('billing') || '';
      if (billing.startsWith('wheel_')) return 'wheel';
      if (billing) return 'model';
      const shortcutView = params.get('view');
      if (
        existing &&
        shortcutView &&
        ['catalog', 'learn', 'exam', 'profile'].includes(shortcutView)
      ) {
        return shortcutView as AppView;
      }
    }
    if (!existing) return 'onboarding';
    return existing.hasCompletedOnboarding ? 'catalog' : 'onboarding';
  });
  const [modelStudioInitialTab, setModelStudioInitialTab] = useState<'model3d' | 'videos' | 'roblox'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const billing = params.get('billing') || '';
      if (billing.startsWith('video_')) return 'videos';
      if (billing.startsWith('rbxcredits_') || (billing && !billing.startsWith('wheel_'))) return 'roblox';
    }
    return 'model3d';
  });
  const [examFocusTopic, setExamFocusTopic] = useState<string | undefined>(undefined);
  const [unlockedRankModal, setUnlockedRankModal] = useState<RankTier | null>(null);
  const [snowEnabled, setSnowEnabled] = useState<boolean>(true);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [trialRoblox, setTrialRoblox] = useState<{ token: string; expiresAt: number } | null>(null);
  const [trialVideo, setTrialVideo] = useState<{ token: string; expiresAt: number } | null>(null);

  const isOnline = useOnlineStatus();
  const activeTheme: 'light' | 'dark' = profile?.theme === 'light' ? 'light' : 'dark';

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', activeTheme === 'dark');
  }, [activeTheme]);

  useEffect(() => {
    if (profile) {
      saveUserProfile(profile);
    }
  }, [profile]);

  // Clear expired 1-hour wheel trials automatically
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setTrialRoblox((prev) => (prev && prev.expiresAt <= now ? null : prev));
      setTrialVideo((prev) => (prev && prev.expiresAt <= now ? null : prev));
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  // Debounced sync of rank updates to Firestore when signed in with Google
  const syncQuestions = profile?.totalQuestionsAnswered ?? 0;
  const syncCorrect = profile?.totalCorrectAnswers ?? 0;
  const syncName = profile?.name ?? '';
  const syncStreak = profile?.streakDays ?? 1;

  useEffect(() => {
    if (!isOnline || !authReady || !firebaseUser || !firebaseUser.emailVerified || !profile) return;
    const timer = window.setTimeout(() => {
      void syncUserLeaderboardEntry(firebaseUser, profile).catch(() => {
        // Errors are logged inside handleFirestoreError; manual sync surfaces UI messages
      });
    }, 1500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, authReady, firebaseUser?.uid, syncQuestions, syncCorrect, syncName, syncStreak]);

  if (!profile) {
    return (
      <WelcomeScreen
        onRegister={(name, email) => {
          const created = createInitialProfile(name, email);
          setProfile(created);
          setCurrentView('onboarding');
        }}
      />
    );
  }

  const currentRank = getRankByQuestions(profile.totalQuestionsAnswered);
  const selectedLangObj = findLanguageById(profile.selectedLanguageId);
  const activeLanguageName =
    profile.selectedLanguageId === 'custom' && profile.customLanguageName
      ? profile.customLanguageName
      : selectedLangObj?.name || 'Python';

  const noteKey =
    profile.selectedLanguageId === 'custom'
      ? `custom:${activeLanguageName.toLowerCase()}`
      : profile.selectedLanguageId;
  const lessonCacheKey = `${profile.selectedLanguageId}:${activeLanguageName.toLowerCase()}:${profile.experienceLevel}`;

  const handleToggleTheme = () => {
    setProfile((prev) =>
      prev ? { ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' } : prev,
    );
  };

  const handleToggleFavorite = (languageId: string) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const current = prev.favoriteLanguageIds || [];
      const next = current.includes(languageId)
        ? current.filter((id) => id !== languageId)
        : [...current, languageId];
      return { ...prev, favoriteLanguageIds: next };
    });
  };

  const handleCacheLesson = (key: string, lesson: LessonContent) => {
    setProfile((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cachedLessons: {
          ...(prev.cachedLessons || {}),
          [key]: lesson,
        },
      };
    });
  };

  const handleSaveNote = (key: string, note: string) => {
    setProfile((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        notesByLanguage: {
          ...(prev.notesByLanguage || {}),
          [key]: note,
        },
      };
    });
  };

  const handleSaveModel = (model: Model3DBlueprint) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const existing = (prev.savedModels || []).filter((m) => m.id !== model.id);
      return {
        ...prev,
        ...computeUpdatedStreak(prev),
        savedModels: [model, ...existing].slice(0, 8),
      };
    });
  };

  const handleDeleteModel = (id: string) => {
    setProfile((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        savedModels: (prev.savedModels || []).filter((m) => m.id !== id),
      };
    });
  };

  const handleCompleteOnboarding = (
    answers: OnboardingAnswer[],
    recommendation: OnboardingRecommendation,
  ) => {
    const levelMap: Record<string, DifficultyLevel> = {
      Principiante: 'Principiante',
      Intermedio: 'Intermedio',
      Avanzado: 'Avanzado',
    };
    const nextLevel = levelMap[recommendation.experienceLevel] || 'Principiante';

    setProfile((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        hasCompletedOnboarding: true,
        experienceLevel: nextLevel,
        onboardingAnswers: answers,
        recommendation,
        ...computeUpdatedStreak(prev),
      };
    });
  };

  const handleSelectLanguage = (languageId: string, customName?: string) => {
    setProfile((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        hasCompletedOnboarding: true,
        selectedLanguageId: languageId,
        customLanguageName: languageId === 'custom' ? customName : undefined,
        ...computeUpdatedStreak(prev),
      };
    });
    setCurrentView('learn');
  };

  const handleStartExamForLanguage = (languageId: string, customName?: string) => {
    setProfile((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        hasCompletedOnboarding: true,
        selectedLanguageId: languageId,
        customLanguageName: languageId === 'custom' ? customName : undefined,
      };
    });
    setExamFocusTopic(undefined);
    setCurrentView('exam');
  };

  const handleLessonCompleted = (languageId: string, topicTitle: string) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const existing = prev.completedLessons[languageId] || [];
      if (existing.includes(topicTitle)) return prev;
      return {
        ...prev,
        ...computeUpdatedStreak(prev),
        completedLessons: {
          ...prev.completedLessons,
          [languageId]: [...existing, topicTitle],
        },
      };
    });
  };

  const handleRecordAnswer = (isCorrect: boolean) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const oldRank = getRankByQuestions(prev.totalQuestionsAnswered);
      const nextAnswered = prev.totalQuestionsAnswered + 1;
      const nextCorrect = prev.totalCorrectAnswers + (isCorrect ? 1 : 0);
      const newRank = getRankByQuestions(nextAnswered);

      if (newRank.level > oldRank.level) {
        setUnlockedRankModal(newRank);
      }

      return {
        ...prev,
        ...computeUpdatedStreak(prev),
        totalQuestionsAnswered: nextAnswered,
        totalCorrectAnswers: nextCorrect,
      };
    });
  };

  const handleFinishExam = (summary: {
    languageId: string;
    languageName: string;
    difficulty: DifficultyLevel;
    correctCount: number;
    totalQuestions: number;
  }) => {
    setProfile((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        ...computeUpdatedStreak(prev),
        examHistory: [
          {
            id: `exam-${Date.now()}`,
            ...summary,
            completedAt: new Date().toISOString(),
          },
          ...prev.examHistory,
        ].slice(0, 30),
      };
    });
  };

  const handleApplyWheelReward = (
    prize: WheelPrize,
    usedFreeSpin: boolean,
    rewardMeta: WheelRewardMeta,
  ) => {
    if (rewardMeta.trialPlan === 'roblox_5' && rewardMeta.trialToken && rewardMeta.trialExpiresAt) {
      setTrialRoblox({
        token: rewardMeta.trialToken,
        expiresAt: rewardMeta.trialExpiresAt,
      });
    } else if (
      rewardMeta.trialPlan === 'video_7' &&
      rewardMeta.trialToken &&
      rewardMeta.trialExpiresAt
    ) {
      setTrialVideo({
        token: rewardMeta.trialToken,
        expiresAt: rewardMeta.trialExpiresAt,
      });
    }

    const historyItem: WheelSpinHistoryItem = {
      id: `spin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      prizeId: prize.id,
      label: prize.label,
      probability: prize.probability,
      usedFreeSpin,
      wonAt: new Date().toISOString(),
    };

    setProfile((prev) => {
      if (!prev) return prev;
      const oldRank = getRankByQuestions(prev.totalQuestionsAnswered);
      const qDelta = rewardMeta.questionsAdded || 0;
      const sDelta = rewardMeta.streakAdded || 0;
      const nextAnswered = prev.totalQuestionsAnswered + qDelta;
      const nextStreak = Math.max(1, prev.streakDays || 1) + sDelta;
      const nextBadges =
        rewardMeta.badgeId && !(prev.holidayBadges || []).includes(rewardMeta.badgeId)
          ? [...(prev.holidayBadges || []), rewardMeta.badgeId]
          : prev.holidayBadges || [];

      if (qDelta > 0) {
        const newRank = getRankByQuestions(nextAnswered);
        if (newRank.level > oldRank.level) {
          setUnlockedRankModal(newRank);
        }
      }

      return {
        ...prev,
        totalQuestionsAnswered: nextAnswered,
        streakDays: nextStreak,
        holidayBadges: nextBadges,
        wheelHistory: [historyItem, ...(prev.wheelHistory || [])].slice(0, 20),
      };
    });
  };

  const handleResetAccount = () => {
    clearUserProfile();
    document.documentElement.classList.add('dark');
    setProfile(null);
    setTrialRoblox(null);
    setTrialVideo(null);
    setCurrentView('onboarding');
    setUnlockedRankModal(null);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-transparent text-[#0F172A] dark:text-slate-100 flex flex-col transition-colors">
      {snowEnabled && <SnowOverlay />}
      <AppHeader
        currentView={currentView}
        onNavigate={(view) => {
          setExamFocusTopic(undefined);
          setCurrentView(view);
        }}
        userName={profile.name}
        currentRank={currentRank}
        isOnline={isOnline}
      />

      <main className="flex-1">
        {currentView === 'onboarding' && (
          <OnboardingInterview
            userName={profile.name}
            onComplete={handleCompleteOnboarding}
            onSelectLanguage={handleSelectLanguage}
            onSkipToCatalog={() => {
              setProfile((prev) =>
                prev ? { ...prev, hasCompletedOnboarding: true } : prev,
              );
              setCurrentView('catalog');
            }}
          />
        )}

        {currentView === 'catalog' && (
          <LanguageCatalog
            userName={profile.name}
            selectedLanguageId={profile.selectedLanguageId}
            activeLanguageName={activeLanguageName}
            totalQuestionsAnswered={profile.totalQuestionsAnswered}
            streakDays={profile.streakDays || 1}
            favoriteLanguageIds={profile.favoriteLanguageIds || []}
            recommendation={profile.recommendation}
            completedLessons={profile.completedLessons}
            onToggleFavorite={handleToggleFavorite}
            onSelectLanguage={handleSelectLanguage}
            onStartExam={handleStartExamForLanguage}
            onRetakeInterview={() => setCurrentView('onboarding')}
            onOpenModelStudio={() => {
              setModelStudioInitialTab('model3d');
              setCurrentView('model');
            }}
            onOpenVideos={() => {
              setModelStudioInitialTab('videos');
              setCurrentView('model');
            }}
            onOpenWheel={() => setCurrentView('wheel')}
          />
        )}

        {currentView === 'learn' && (
          <LessonStudio
            languageId={profile.selectedLanguageId}
            languageName={activeLanguageName}
            level={profile.experienceLevel}
            completedTopics={profile.completedLessons[profile.selectedLanguageId] || []}
            cachedLesson={profile.cachedLessons?.[lessonCacheKey]}
            savedNote={profile.notesByLanguage?.[noteKey] || ''}
            onCacheLesson={handleCacheLesson}
            onSaveNote={handleSaveNote}
            onLessonCompleted={handleLessonCompleted}
            onChangeLevel={(newLevel) =>
              setProfile((prev) =>
                prev ? { ...prev, experienceLevel: newLevel } : prev,
              )
            }
            onOpenCatalog={() => setCurrentView('catalog')}
            onTakeExam={(topic) => {
              setExamFocusTopic(topic);
              setCurrentView('exam');
            }}
          />
        )}

        {currentView === 'exam' && (
          <ExamArena
            initialLanguageId={profile.selectedLanguageId}
            initialLanguageName={activeLanguageName}
            initialTopic={examFocusTopic}
            totalQuestionsAnswered={profile.totalQuestionsAnswered}
            onRecordAnswer={handleRecordAnswer}
            onFinishExam={handleFinishExam}
            onGoToProfile={() => setCurrentView('profile')}
            onReviewInTutor={(langId, langName) => handleSelectLanguage(langId, langName)}
          />
        )}

        {currentView === 'model' &&
          (isOnline ? (
            <ModelStudio
              userEmail={profile.email}
              initialTab={modelStudioInitialTab}
              trialRobloxToken={
                trialRoblox && trialRoblox.expiresAt > Date.now() ? trialRoblox.token : null
              }
              trialVideoToken={
                trialVideo && trialVideo.expiresAt > Date.now() ? trialVideo.token : null
              }
              savedModels={profile.savedModels || []}
              onSaveModel={handleSaveModel}
              onDeleteModel={handleDeleteModel}
              onOpenCatalog={() => setCurrentView('catalog')}
            />
          ) : (
            <OnlineRequiredGate
              title="Estudio 3D, Videos IA y Roblox Studio"
              description="La generación de modelos 3D, videos con IA, créditos y conexión con Roblox Studio requieren conexión a internet."
              onGoToLearn={() => setCurrentView('learn')}
              onGoToExams={() => setCurrentView('exam')}
              onGoToCatalog={() => setCurrentView('catalog')}
            />
          ))}

        {currentView === 'wheel' &&
          (isOnline ? (
            <ChristmasWheel
              profile={profile}
              trialRoblox={trialRoblox}
              trialVideo={trialVideo}
              onApplyReward={handleApplyWheelReward}
              onOpenRoblox={() => {
                setModelStudioInitialTab('roblox');
                setCurrentView('model');
              }}
              onOpenVideos={() => {
                setModelStudioInitialTab('videos');
                setCurrentView('model');
              }}
              onOpenProfile={() => setCurrentView('profile')}
              onOpenLeaderboard={() => setCurrentView('leaderboard')}
            />
          ) : (
            <OnlineRequiredGate
              title="Ruleta de Navidad"
              description="La ruleta diaria, la entrega de premios y las giradas extra ($3 USD) requieren conexión a internet para validarse en el servidor."
              onGoToLearn={() => setCurrentView('learn')}
              onGoToExams={() => setCurrentView('exam')}
              onGoToCatalog={() => setCurrentView('catalog')}
            />
          ))}

        {currentView === 'leaderboard' &&
          (isOnline ? (
            <LeaderboardView
              profile={profile}
              firebaseUser={firebaseUser}
              authReady={authReady}
              onStartExam={() => {
                setExamFocusTopic(undefined);
                setCurrentView('exam');
              }}
              onMergeRemoteProgress={(questions, correct, streakDays) => {
                setProfile((prev) => {
                  if (!prev) return prev;
                  const nextQ = Math.max(prev.totalQuestionsAnswered, questions);
                  const nextC = Math.min(nextQ, Math.max(prev.totalCorrectAnswers, correct));
                  const nextS = Math.max(prev.streakDays || 1, streakDays);
                  if (
                    nextQ === prev.totalQuestionsAnswered &&
                    nextC === prev.totalCorrectAnswers &&
                    nextS === (prev.streakDays || 1)
                  ) {
                    return prev;
                  }
                  return {
                    ...prev,
                    totalQuestionsAnswered: nextQ,
                    totalCorrectAnswers: nextC,
                    streakDays: nextS,
                  };
                });
              }}
            />
          ) : (
            <OnlineRequiredGate
              title="Ranking Global"
              description="La tabla global y la sincronización con tu cuenta de Google requieren conexión a internet. Tu progreso local se sigue guardando."
              onGoToLearn={() => setCurrentView('learn')}
              onGoToExams={() => setCurrentView('exam')}
              onGoToCatalog={() => setCurrentView('catalog')}
            />
          ))}

        {currentView === 'profile' && (
          <ProfileView
            profile={profile}
            theme={activeTheme}
            onToggleTheme={handleToggleTheme}
            onUpdateName={(newName) =>
              setProfile((prev) => (prev ? { ...prev, name: newName } : prev))
            }
            onResetAccount={handleResetAccount}
            onStartExam={() => {
              setExamFocusTopic(undefined);
              setCurrentView('exam');
            }}
            onOpenLeaderboard={() => setCurrentView('leaderboard')}
            onOpenVideos={() => {
              setModelStudioInitialTab('videos');
              setCurrentView('model');
            }}
            onOpenRoblox={() => {
              setModelStudioInitialTab('roblox');
              setCurrentView('model');
            }}
            onOpenWheel={() => setCurrentView('wheel')}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 py-5">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 text-xs text-[#64748B] dark:text-slate-400 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <img
              src="/src/assets/images/api_studio_logo_mark_1798165359518.jpg"
              alt=""
              className="h-6 w-6 rounded-md bg-[#0B1220] object-cover"
            />
            <span className="font-medium text-[#0F172A] dark:text-slate-100">API STUDIOS</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="tabular-nums">
              54 lenguajes · 50 rangos · Perfil {profile.name} · Rango {currentRank.name}
            </span>
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setSnowEnabled((s) => !s)}
              aria-label={snowEnabled ? 'Desactivar nieve' : 'Activar nieve'}
              aria-pressed={snowEnabled}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-[#334155] dark:text-slate-200 cursor-pointer hover:border-[#0284C7]"
            >
              <Snowflake
                className={`h-3.5 w-3.5 ${snowEnabled ? 'text-sky-400' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              {snowEnabled ? 'Nieve' : 'Sin nieve'}
            </button>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={activeTheme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-[#334155] dark:text-slate-200 cursor-pointer hover:border-[#0284C7]"
            >
              {activeTheme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  Claro
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  Oscuro
                </>
              )}
            </button>
          </div>
        </div>
      </footer>

      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-[45] inline-flex items-center gap-2 rounded-lg border border-emerald-400/40 bg-[#0B1220]/95 px-3 py-1.5 text-xs font-medium text-emerald-300 shadow-lg backdrop-blur-sm"
        >
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          Sin internet — Aprendizaje disponible offline
        </div>
      )}

      {unlockedRankModal && (
        <RankUnlockModal
          rank={unlockedRankModal}
          userName={profile.name}
          onClose={() => setUnlockedRankModal(null)}
          onViewProfile={() => {
            setUnlockedRankModal(null);
            setCurrentView('profile');
          }}
        />
      )}
    </div>
  );
}
