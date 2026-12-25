import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Box, Compass, Film, Flame, Gift, Search, Star, WifiOff } from 'lucide-react';
import {
  LANGUAGE_CATEGORIES,
  PROGRAMMING_LANGUAGES,
} from '../data/languages';
import { getRankProgress } from '../data/ranks';
import { useOnlineStatus } from '../lib/useOnlineStatus';
import { LanguageCategory, OnboardingRecommendation } from '../types';
import { DownloadAppBanner } from './DownloadAppBanner';

interface LanguageCatalogProps {
  userName: string;
  selectedLanguageId: string;
  activeLanguageName: string;
  totalQuestionsAnswered: number;
  streakDays: number;
  favoriteLanguageIds: string[];
  recommendation: OnboardingRecommendation | null;
  completedLessons: Record<string, string[]>;
  onToggleFavorite: (languageId: string) => void;
  onSelectLanguage: (languageId: string, customName?: string) => void;
  onStartExam: (languageId: string, customName?: string) => void;
  onRetakeInterview: () => void;
  onOpenModelStudio: () => void;
  onOpenVideos: () => void;
  onOpenWheel: () => void;
}

export const LanguageCatalog: React.FC<LanguageCatalogProps> = ({
  userName,
  selectedLanguageId,
  activeLanguageName,
  totalQuestionsAnswered,
  streakDays,
  favoriteLanguageIds,
  recommendation,
  completedLessons,
  onToggleFavorite,
  onSelectLanguage,
  onStartExam,
  onRetakeInterview,
  onOpenModelStudio,
  onOpenVideos,
  onOpenWheel,
}) => {
  const isOnline = useOnlineStatus();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<LanguageCategory | 'Favoritos'>('Todos');
  const [customLanguage, setCustomLanguage] = useState('');

  const favoritesSet = useMemo(() => new Set(favoriteLanguageIds), [favoriteLanguageIds]);

  const recommendedIds = useMemo(
    () => new Set((recommendation?.recommendedIds || []).map((id) => id.toLowerCase())),
    [recommendation],
  );

  const recommendedLanguages = useMemo(
    () => PROGRAMMING_LANGUAGES.filter((lang) => recommendedIds.has(lang.id)),
    [recommendedIds],
  );

  const rankProgress = getRankProgress(totalQuestionsAnswered);
  const { currentRank, nextRank, questionsIntoCurrent, progressPercent } = rankProgress;

  const filteredLanguages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PROGRAMMING_LANGUAGES.filter((lang) => {
      if (activeCategory === 'Favoritos' && !favoritesSet.has(lang.id)) {
        return false;
      }
      const matchesCat =
        activeCategory === 'Todos' ||
        activeCategory === 'Favoritos' ||
        lang.category === activeCategory;
      const matchesSearch =
        !q ||
        lang.name.toLowerCase().includes(q) ||
        lang.category.toLowerCase().includes(q) ||
        lang.description.toLowerCase().includes(q) ||
        lang.useCases.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [activeCategory, favoritesSet, search]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customLanguage.trim();
    if (!trimmed) return;
    onSelectLanguage('custom', trimmed);
    setCustomLanguage('');
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      {/* Compact quick-resume dashboard banner */}
      <section className="mb-8 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#0284C7] dark:text-sky-400">
              <span>
                Hola, {userName} · Rango {currentRank.name} ({currentRank.level}/50)
              </span>
              {!isOnline && (
                <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  Aprender sin internet
                </span>
              )}
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100 sm:text-3xl">
              Continúa tu ruta en {activeLanguageName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-[#475569] dark:text-slate-400 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                Racha de {Math.max(1, streakDays)}{' '}
                {Math.max(1, streakDays) === 1 ? 'día' : 'días'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{totalQuestionsAnswered} preguntas respondidas</span>
              {nextRank && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {questionsIntoCurrent}/5 para {nextRank.name}
                  </span>
                </>
              )}
            </div>
            <div className="mt-2 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-slate-800">
              <div
                className="h-full bg-[#0284C7] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onSelectLanguage(selectedLanguageId, activeLanguageName)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0284C7] px-5 py-2 text-sm font-semibold text-white cursor-pointer hover:bg-[#0369A1] transition-colors whitespace-nowrap"
            >
              <span>Continuar {activeLanguageName}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onStartExam(selectedLanguageId, activeLanguageName)}
              className="min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors whitespace-nowrap"
            >
              Examen rápido
            </button>
            <button
              type="button"
              onClick={onOpenModelStudio}
              title={!isOnline ? 'Requiere internet' : undefined}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-500/10 px-4 py-2 text-sm font-semibold text-[#0284C7] dark:text-sky-300 cursor-pointer hover:bg-sky-500/20 transition-colors whitespace-nowrap ${
                !isOnline ? 'opacity-55' : ''
              }`}
            >
              <Box className="h-4 w-4" aria-hidden="true" />
              Modelar 3D
            </button>
            <button
              type="button"
              onClick={onOpenVideos}
              title={!isOnline ? 'Requiere internet' : undefined}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-indigo-500/50 bg-indigo-500/10 px-4 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer hover:bg-indigo-500/20 transition-colors whitespace-nowrap ${
                !isOnline ? 'opacity-55' : ''
              }`}
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              Videos IA
            </button>
            <button
              type="button"
              onClick={onOpenWheel}
              title={!isOnline ? 'Requiere internet' : undefined}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-400/15 px-4 py-2 text-sm font-semibold text-amber-700 dark:text-amber-200 cursor-pointer hover:bg-amber-400/25 transition-colors whitespace-nowrap ${
                !isOnline ? 'opacity-55' : ''
              }`}
            >
              <Gift className="h-4 w-4" aria-hidden="true" />
              Ruleta Navidad
            </button>
          </div>
        </div>
      </section>

      <DownloadAppBanner />

      {/* Catalog Header row */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] dark:border-slate-800 pb-5 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Catálogo completo · {PROGRAMMING_LANGUAGES.length} lenguajes
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100">
            Explora todos los lenguajes
          </h2>
        </div>

        <button
          type="button"
          onClick={onRetakeInterview}
          className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 md:self-auto"
        >
          <Compass className="h-4 w-4" aria-hidden="true" />
          Repetir entrevista IA
        </button>
      </div>

      {/* AI recommendations strip if available */}
      {recommendedLanguages.length > 0 && (
        <section className="mt-6 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 p-6">
          <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-slate-100">
            Recomendados para ti según tu entrevista
          </h3>
          {recommendation?.firstGoal && (
            <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
              Objetivo sugerido: {recommendation.firstGoal}
            </p>
          )}

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recommendedLanguages.map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => onSelectLanguage(lang.id)}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/70 p-3.5 text-left cursor-pointer hover:border-[#0284C7] dark:hover:border-sky-400 hover:bg-[#FFFFFF] dark:hover:bg-slate-800 transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                    {lang.name}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                    {lang.difficulty}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-sky-400" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search + Custom language toolbar */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar lenguaje (Python, Rust, SQL...)"
            aria-label="Buscar lenguaje de programación"
            className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 py-2.5 pl-9 pr-3.5 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
          />
        </div>

        <form onSubmit={handleCustomSubmit} className="flex w-full gap-2 lg:w-auto">
          <input
            type="text"
            value={customLanguage}
            onChange={(e) => setCustomLanguage(e.target.value)}
            placeholder="Otro lenguaje (ej. Zig, ABAP, Racket)"
            maxLength={40}
            aria-label="Aprender un lenguaje personalizado"
            className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 px-3.5 py-2 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 lg:w-64"
          />
          <button
            type="submit"
            disabled={!customLanguage.trim()}
            className="min-h-[40px] rounded-lg bg-[#0F172A] dark:bg-slate-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#1E293B] dark:hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 transition-colors"
          >
            Aprender
          </button>
        </form>
      </div>

      {/* Category tabs (including Favoritos) */}
      <div
        role="tablist"
        aria-label="Filtrar por categoría"
        className="mt-4 flex gap-1.5 overflow-x-auto pb-2"
      >
        {(['Todos', 'Favoritos', ...LANGUAGE_CATEGORIES.slice(1)] as Array<LanguageCategory | 'Favoritos'>).map(
          (category) => {
            const active = activeCategory === category;
            const label =
              category === 'Favoritos' && favoriteLanguageIds.length > 0
                ? `Favoritos (${favoriteLanguageIds.length})`
                : category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(category)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-[#FFFFFF] dark:bg-slate-900 text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700 hover:border-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          },
        )}
      </div>

      {/* Languages Grid */}
      {filteredLanguages.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-10 text-center">
          {activeCategory === 'Favoritos' && !search.trim() ? (
            <>
              <p className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                Aún no tienes lenguajes favoritos
              </p>
              <p className="mt-1 text-sm text-[#475569] dark:text-slate-400">
                Pulsa el icono de estrella en cualquier lenguaje para guardarlo aquí.
              </p>
              <button
                type="button"
                onClick={() => setActiveCategory('Todos')}
                className="mt-4 rounded-lg bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white cursor-pointer hover:bg-[#0369A1]"
              >
                Ver todos los lenguajes
              </button>
            </>
          ) : (
            <>
              <p className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                No encontramos “{search}” en la lista principal
              </p>
              <p className="mt-1 text-sm text-[#475569] dark:text-slate-400">
                Igualmente la IA puede enseñarte cualquier lenguaje paso a paso.
              </p>
              <button
                type="button"
                onClick={() => onSelectLanguage('custom', search.trim())}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white cursor-pointer hover:bg-[#0369A1]"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Aprender {search.trim()} ahora
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLanguages.map((lang) => {
            const isSelected = lang.id === selectedLanguageId;
            const isFav = favoritesSet.has(lang.id);
            const lessonsDone = completedLessons[lang.id]?.length || 0;
            return (
              <article
                key={lang.id}
                className={`flex flex-col justify-between rounded-xl border bg-[#FFFFFF] dark:bg-slate-900 p-5 transition-colors ${
                  isSelected
                    ? 'border-[#0284C7] dark:border-sky-400'
                    : 'border-[#E2E8F0] dark:border-slate-800 hover:border-[#94A3B8] dark:hover:border-slate-600'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold text-white"
                        style={{ backgroundColor: lang.accentHex }}
                        aria-hidden="true"
                      >
                        {lang.monogram}
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-slate-100 truncate">
                          {lang.name}
                        </h3>
                        <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                          {lang.category} · {lang.difficulty}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(lang.id)}
                      aria-label={isFav ? `Quitar ${lang.name} de favoritos` : `Agregar ${lang.name} a favoritos`}
                      aria-pressed={isFav}
                      className={`rounded-md p-1.5 cursor-pointer transition-colors shrink-0 ${
                        isFav
                          ? 'text-[#D97706]'
                          : 'text-[#94A3B8] hover:text-[#D97706] dark:text-slate-500'
                      }`}
                    >
                      <Star
                        className="h-4 w-4"
                        fill={isFav ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <p className="mt-3.5 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
                    {lang.description}
                  </p>
                  <p className="mt-2.5 text-xs text-[#64748B] dark:text-slate-400">
                    <span className="font-medium text-[#334155] dark:text-slate-200">Usos:</span>{' '}
                    {lang.useCases}
                  </p>
                  {lessonsDone > 0 && (
                    <p className="mt-2 text-xs font-medium text-[#059669] dark:text-emerald-400 tabular-nums">
                      {lessonsDone}{' '}
                      {lessonsDone === 1 ? 'lección completada' : 'lecciones completadas'}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-2 border-t border-[#F1F5F9] dark:border-slate-800 pt-4">
                  <button
                    type="button"
                    onClick={() => onSelectLanguage(lang.id)}
                    className="flex-1 min-h-[38px] rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1] transition-colors whitespace-nowrap"
                  >
                    Aprender paso a paso
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartExam(lang.id)}
                    className="min-h-[38px] rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
                  >
                    Examen
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
