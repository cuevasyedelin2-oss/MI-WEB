export type AppView =
  | 'onboarding'
  | 'catalog'
  | 'learn'
  | 'exam'
  | 'model'
  | 'leaderboard'
  | 'wheel'
  | 'profile';

export type ModelPartShape =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'capsule'
  | 'dodecahedron'
  | 'icosahedron'
  | 'octahedron'
  | 'plane'
  | 'ring'
  | 'torusKnot';

export interface ModelPartSpec {
  name: string;
  shape: ModelPartShape;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color: string;
  metalness: number;
  roughness: number;
  opacity?: number;
  emissive?: string;
  emissiveIntensity?: number;
}

export interface Model3DBlueprint {
  id: string;
  title: string;
  description: string;
  category: string;
  parts: ModelPartSpec[];
  tips?: string;
  createdAt: string;
}

export type RobloxPerformanceMode = 'fast' | 'balanced' | 'pro';

export interface RobloxCreditPack {
  id: 'credits_20' | 'credits_50' | 'credits_120';
  credits: number;
  priceUsd: number;
  label: string;
  badge?: string;
}

export interface RobloxQuotaStatus {
  dailyFreeLimit: number;
  usedToday: number;
  remainingToday: number;
  paidCredits: number;
  totalAvailable: number;
  creditPacks: RobloxCreditPack[];
  subscribed: boolean;
  unlimited: boolean;
  nextResetIso: string;
  stripeConfigured: boolean;
  canSend: boolean;
  modeCosts: Record<RobloxPerformanceMode, number>;
  reasonIfBlocked?: string;
}

export interface RobloxCommandItem {
  id: string;
  prompt: string;
  title: string;
  summary: string;
  luauCode: string;
  category: string;
  performanceMode?: RobloxPerformanceMode;
  status: 'draft' | 'queued' | 'running' | 'completed' | 'failed';
  resultMessage?: string;
  createdAt: string;
}

export interface RobloxBridgeSession {
  sessionId: string;
  pairingToken: string;
  lastHeartbeatAt: string | null;
  connected: boolean;
}

export interface BillingStatus {
  stripeConfigured: boolean;
  monthlyPriceUsd: number;
  planName: string;
  active: boolean;
  previewBridgeAllowed: boolean;
  customerEmail?: string;
  expiresAt?: string;
}

export type VideoAspectRatio = '16:9' | '9:16';
export type VideoVisualStyle = 'cinematografico' | 'neon' | 'minimalista' | 'calido';

export interface VideoSceneSpec {
  sceneNumber: number;
  title: string;
  narration: string;
  caption: string;
  visualPrompt: string;
  accentHex: string;
  secondaryHex: string;
  bgHex: string;
  motif: 'waves' | 'grid' | 'particles' | 'rings' | 'horizon' | 'prism';
  durationSeconds: number;
}

export interface GeneratedVideoProject {
  id: string;
  title: string;
  topic: string;
  aspectRatio: VideoAspectRatio;
  visualStyle: VideoVisualStyle;
  voiceName: string;
  fullNarration: string;
  scenes: VideoSceneSpec[];
  narratorAudioBase64?: string;
  narratorMimeType?: string;
  createdAt: string;
}

export interface VideoQuotaStatus {
  freeLimit: number;
  freeUsed: number;
  freeRemaining: number;
  paidDailyLimit: number;
  paidUsedToday: number;
  paidRemainingToday: number;
  monthlyPriceUsd: number;
  stripeConfigured: boolean;
  subscribed: boolean;
  canGenerate: boolean;
  customerEmail?: string;
  expiresAt?: string;
  reasonIfBlocked?: string;
}

export type LanguageCategory =
  | 'Todos'
  | 'Web y Frontend'
  | 'Backend y Sistemas'
  | 'Móvil y Escritorio'
  | 'Datos e IA'
  | 'Bases de Datos'
  | 'Scripting y DevOps'
  | 'Funcional y Académico'
  | 'Web3 y Hardware';

export type DifficultyLevel = 'Principiante' | 'Intermedio' | 'Avanzado';

export interface ProgrammingLanguage {
  id: string;
  name: string;
  category: Exclude<LanguageCategory, 'Todos'>;
  difficulty: DifficultyLevel;
  description: string;
  useCases: string;
  year: number;
  monogram: string;
  accentHex: string;
}

export interface RankTier {
  level: number;
  name: string;
  group: 'Inicial' | 'Técnico' | 'Avanzado' | 'Comunidad' | 'Élite' | 'Legendario';
  minQuestions: number;
  description: string;
}

export interface LeaderboardEntryView {
  userId: string;
  displayName: string;
  rankLevel: number;
  rankName: string;
  rankGroup: RankTier['group'];
  totalQuestionsAnswered: number;
  totalCorrectAnswers: number;
  streakDays: number;
  updatedAtIso?: string;
}

export interface OnboardingAnswer {
  question: string;
  answer: string;
}

export interface OnboardingRecommendation {
  greeting: string;
  experienceLevel: string;
  recommendedIds: string[];
  reasons: Array<{
    id: string;
    language: string;
    reason: string;
  }>;
  firstGoal: string;
}

export interface LessonStep {
  heading: string;
  explanation: string;
  code?: string;
  tip?: string;
}

export interface LessonContent {
  title: string;
  objective: string;
  estimatedMinutes: number;
  steps: LessonStep[];
  fullCodeExample: string;
  challenge: {
    prompt: string;
    hint: string;
    expectedIdea: string;
  };
  nextTopicSuggestion: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ExamQuestion {
  question: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ExamData {
  title: string;
  summary: string;
  questions: ExamQuestion[];
}

export interface ExamHistoryItem {
  id: string;
  languageId: string;
  languageName: string;
  difficulty: string;
  correctCount: number;
  totalQuestions: number;
  completedAt: string;
}

export interface UserProfile {
  name: string;
  email: string;
  createdAt: string;
  hasCompletedOnboarding: boolean;
  experienceLevel: DifficultyLevel;
  selectedLanguageId: string;
  customLanguageName?: string;
  onboardingAnswers: OnboardingAnswer[];
  recommendation: OnboardingRecommendation | null;
  totalQuestionsAnswered: number;
  totalCorrectAnswers: number;
  completedLessons: Record<string, string[]>;
  examHistory: ExamHistoryItem[];
  favoriteLanguageIds?: string[];
  notesByLanguage?: Record<string, string>;
  cachedLessons?: Record<string, LessonContent>;
  savedModels?: Model3DBlueprint[];
  streakDays?: number;
  lastActiveDate?: string;
  theme?: 'light' | 'dark';
  holidayBadges?: string[];
  wheelHistory?: WheelSpinHistoryItem[];
}

export interface WheelPrize {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  probability: number;
  color: string;
  accent: string;
  kind: 'questions' | 'trial_roblox' | 'trial_video' | 'bonus_video' | 'streak' | 'badge' | 'none';
  amount: number;
}

export interface WheelStatus {
  prizes: WheelPrize[];
  freeSpinAvailableToday: boolean;
  nextFreeResetIso: string;
  paidCreditsRemaining: number;
  spinPriceUsd: number;
  stripeConfigured: boolean;
  todayKey: string;
}

export interface WheelSpinHistoryItem {
  id: string;
  prizeId: string;
  label: string;
  probability: number;
  usedFreeSpin: boolean;
  wonAt: string;
}
