import React, { useMemo, useState } from 'react';
import { Award, Check, Flame, Lock, Moon, Pencil, Sun, Trash2, Trophy } from 'lucide-react';
import { ALL_RANKS, getRankProgress } from '../data/ranks';
import { RankTier, UserProfile } from '../types';
import { SecurityCenter } from './SecurityCenter';
import { SubscriptionsPanel } from './SubscriptionsPanel';
import { DownloadAppBanner } from './DownloadAppBanner';

interface ProfileViewProps {
  profile: UserProfile;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onUpdateName: (newName: string) => void;
  onResetAccount: () => void;
  onStartExam: () => void;
  onOpenLeaderboard: () => void;
  onOpenVideos: () => void;
  onOpenRoblox: () => void;
  onOpenWheel: () => void;
}

const RANK_SHOWCASE_IMAGE = '/src/assets/images/rank_emblem_showcase_1798163658981.jpg';

const GROUP_FILTERS: Array<'Todos' | 'Desbloqueados' | RankTier['group']> = [
  'Todos',
  'Desbloqueados',
  'Inicial',
  'Técnico',
  'Comunidad',
  'Avanzado',
  'Élite',
  'Legendario',
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  theme,
  onToggleTheme,
  onUpdateName,
  onResetAccount,
  onStartExam,
  onOpenLeaderboard,
  onOpenVideos,
  onOpenRoblox,
  onOpenWheel,
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [groupFilter, setGroupFilter] = useState<(typeof GROUP_FILTERS)[number]>('Todos');
  const [confirmReset, setConfirmReset] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const progress = getRankProgress(profile.totalQuestionsAnswered);
  const { currentRank, nextRank, questionsIntoCurrent, questionsNeededForNext, progressPercent } =
    progress;

  const totalLessons = useMemo(
    () => Object.values(profile.completedLessons).reduce((sum, list) => sum + list.length, 0),
    [profile.completedLessons],
  );

  const accuracy =
    profile.totalQuestionsAnswered > 0
      ? Math.round((profile.totalCorrectAnswers / profile.totalQuestionsAnswered) * 100)
      : 0;

  const streakDays = Math.max(1, profile.streakDays || 1);

  const visibleRanks = useMemo(() => {
    return ALL_RANKS.filter((rank) => {
      if (groupFilter === 'Todos') return true;
      if (groupFilter === 'Desbloqueados') return rank.level <= currentRank.level;
      return rank.group === groupFilter;
    });
  }, [currentRank.level, groupFilter]);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (trimmed.length >= 2) {
      onUpdateName(trimmed);
      setIsEditingName(false);
    }
  };

  const initials = profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      {/* Top profile showcase split */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Identity & Rank card */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-7 sm:p-8 lg:col-span-8">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
            <div className="flex items-start gap-4">
              <div
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] dark:bg-sky-600 font-display text-xl font-bold text-white"
              >
                {initials || 'AP'}
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                  Tu perfil en API STUDIOS
                </p>
                {!isEditingName ? (
                  <div className="mt-1 flex flex-wrap items-center gap-2.5">
                    <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100 sm:text-3xl">
                      Perfil {profile.name}
                    </h1>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftName(profile.name);
                        setIsEditingName(true);
                      }}
                      aria-label="Editar nombre de perfil"
                      className="rounded-md p-1.5 text-[#64748B] dark:text-slate-400 cursor-pointer hover:bg-[#F1F5F9] dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-white"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSaveName} className="mt-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      maxLength={32}
                      className="rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-950 px-3 py-1.5 text-sm font-medium text-[#0F172A] dark:text-slate-100 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1]"
                    >
                      Guardar
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingName(false)}
                      className="text-xs text-[#64748B] dark:text-slate-400 cursor-pointer hover:text-[#0F172A] dark:hover:text-white"
                    >
                      Cancelar
                    </button>
                  </form>
                )}

                <p className="mt-1.5 font-display text-lg font-semibold text-[#0284C7] dark:text-sky-400">
                  Rango {currentRank.name}
                  <span className="ml-2 text-xs font-sans font-medium text-[#64748B] dark:text-slate-400 tabular-nums">
                    Nivel {currentRank.level} de 50 · {currentRank.group}
                  </span>
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#475569] dark:text-slate-400 tabular-nums">
                  <Flame className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                  Racha actual: {streakDays} {streakDays === 1 ? 'día' : 'días'}
                  {profile.email ? ` · ${profile.email}` : ''}
                </p>
                {profile.holidayBadges?.includes('espiritu_navideno') && (
                  <div className="mt-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/50 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-200">
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      Espíritu Navideño
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400 whitespace-nowrap"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                Top 10 Global
              </button>
              <button
                type="button"
                onClick={onStartExam}
                className="min-h-[40px] rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1] whitespace-nowrap"
              >
                Subir de rango
              </button>
            </div>
          </div>

          <div className="mt-8 rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-[#0F172A] dark:text-slate-100">
                {nextRank
                  ? `Próximo rango: ${nextRank.name} (Nivel ${nextRank.level})`
                  : 'Alcanzaste el rango máximo 50 de 50'}
              </span>
              <span className="font-mono text-xs text-[#475569] dark:text-slate-300 tabular-nums">
                {nextRank
                  ? `${questionsIntoCurrent}/5 preguntas · faltan ${questionsNeededForNext}`
                  : '100% completado'}
              </span>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-slate-700">
              <div
                className="h-full bg-[#0284C7] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Visual staircase card */}
        <div className="relative overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800 lg:col-span-4 min-h-[220px]">
          {!imgFailed ? (
            <img
              src={RANK_SHOWCASE_IMAGE}
              alt="Escalera geométrica representando los 50 rangos de progreso"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <Award className="h-12 w-12 text-[#D97706]" aria-hidden="true" />
              <p className="font-display mt-3 text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                50 Rangos de Progreso
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Full-width 4-column KPI Strip */}
      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Preguntas respondidas</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#0F172A] dark:text-slate-100 tabular-nums">
            {profile.totalQuestionsAnswered}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Precisión en exámenes</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#059669] dark:text-emerald-400 tabular-nums">
            {accuracy}%
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Exámenes completados</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#0284C7] dark:text-sky-400 tabular-nums">
            {profile.examHistory.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-5">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Lecciones completadas</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#0F172A] dark:text-slate-100 tabular-nums">
            {totalLessons}
          </p>
        </div>
      </section>

      {/* Recent exam history */}
      {profile.examHistory.length > 0 && (
        <section className="mt-8 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-6">
          <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-slate-100">
            Historial reciente de exámenes
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-slate-800 text-xs font-medium text-[#64748B] dark:text-slate-400">
                  <th className="py-2.5 pr-4">Lenguaje</th>
                  <th className="py-2.5 pr-4">Nivel</th>
                  <th className="py-2.5 pr-4">Resultado</th>
                  <th className="py-2.5 text-right">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {profile.examHistory.slice(0, 8).map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-4 font-medium text-[#0F172A] dark:text-slate-100">
                      {item.languageName}
                    </td>
                    <td className="py-3 pr-4 text-[#475569] dark:text-slate-300">
                      {item.difficulty}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs tabular-nums text-[#059669] dark:text-emerald-400">
                      {item.correctCount}/{item.totalQuestions} (
                      {Math.round((item.correctCount / item.totalQuestions) * 100)}%)
                    </td>
                    <td className="py-3 text-right text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                      {new Date(item.completedAt).toLocaleDateString('es')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Full 50 ranks gallery */}
      <section className="mt-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-slate-100">
              Escalera de los 50 rangos
            </h2>
            <p className="mt-1 text-sm text-[#475569] dark:text-slate-400">
              Desbloqueas un nuevo rango cada 5 preguntas respondidas en tus exámenes.
            </p>
          </div>
          <p className="font-mono text-xs text-[#0284C7] dark:text-sky-400 tabular-nums">
            {currentRank.level} / 50 desbloqueados
          </p>
        </div>

        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-2">
          {GROUP_FILTERS.map((group) => {
            const active = groupFilter === group;
            return (
              <button
                key={group}
                type="button"
                onClick={() => setGroupFilter(group)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0284C7] text-white'
                    : 'border border-[#E2E8F0] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 text-[#475569] dark:text-slate-300 hover:border-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {group}
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {visibleRanks.map((rank) => {
            const isUnlocked = rank.level <= currentRank.level;
            const isCurrent = rank.level === currentRank.level;
            return (
              <div
                key={rank.level}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  isCurrent
                    ? 'border-[#0284C7] dark:border-sky-400 bg-[#F0F9FF] dark:bg-sky-950/40'
                    : isUnlocked
                      ? 'border-[#E2E8F0] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900'
                      : 'border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/50 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#64748B] dark:text-slate-400 tabular-nums">
                      #{rank.level}
                    </span>
                    {isUnlocked ? (
                      <Check
                        className={`h-4 w-4 ${isCurrent ? 'text-[#0284C7] dark:text-sky-400' : 'text-[#059669] dark:text-emerald-400'}`}
                        aria-label="Desbloqueado"
                      />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-[#94A3B8] dark:text-slate-500" aria-label="Bloqueado" />
                    )}
                  </div>

                  <p className="font-display mt-2 text-sm font-bold text-[#0F172A] dark:text-slate-100">
                    {rank.name}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-[#475569] dark:text-slate-400">
                    {rank.description}
                  </p>
                </div>

                <p className="mt-3 border-t border-[#E2E8F0]/70 dark:border-slate-800 pt-2 text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                  {rank.group} · {rank.minQuestions} preguntas
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-8">
        <DownloadAppBanner />
      </div>

      <SubscriptionsPanel
        userEmail={profile.email}
        onOpenVideos={onOpenVideos}
        onOpenRoblox={onOpenRoblox}
        onOpenWheel={onOpenWheel}
      />

      <SecurityCenter />

      {/* Preferences & account management footer */}
      <section className="mt-10 flex flex-col gap-4 border-t border-[#E2E8F0] dark:border-slate-800 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7]"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              Cambiar a modo claro
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-[#475569]" aria-hidden="true" />
              Cambiar a modo oscuro
            </>
          )}
        </button>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 self-start text-xs font-medium text-[#64748B] dark:text-slate-400 cursor-pointer hover:text-[#DC2626] dark:hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Cambiar de perfil o reiniciar progreso local
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#FECACA] dark:border-red-900 bg-[#FEF2F2] dark:bg-red-950/40 p-4">
            <p className="text-sm text-[#991B1B] dark:text-red-200">
              Esto borrará tu perfil y progreso guardado en este navegador. ¿Continuar?
            </p>
            <button
              type="button"
              onClick={onResetAccount}
              className="rounded-md bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#B91C1C]"
            >
              Sí, reiniciar
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="text-xs font-medium text-[#475569] dark:text-slate-300 cursor-pointer hover:text-[#0F172A] dark:hover:text-white"
            >
              Cancelar
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
