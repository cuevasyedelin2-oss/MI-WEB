import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  Crown,
  Flame,
  Loader2,
  LogIn,
  LogOut,
  Medal,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Trophy,
} from 'lucide-react';
import { getRankByQuestions } from '../data/ranks';
import {
  fetchLeaderboardTopEntries,
  removeUserLeaderboardEntry,
  signInWithGoogleForRanking,
  signOutFromRanking,
  syncUserLeaderboardEntry,
} from '../lib/firebase';
import type { LeaderboardEntryView, UserProfile } from '../types';

interface LeaderboardViewProps {
  profile: UserProfile;
  firebaseUser: User | null;
  authReady: boolean;
  onStartExam: () => void;
  onMergeRemoteProgress?: (questions: number, correct: number, streakDays: number) => void;
}

function getAccuracy(entry: { totalQuestionsAnswered: number; totalCorrectAnswers: number }): number {
  if (entry.totalQuestionsAnswered <= 0) return 0;
  return Math.round((entry.totalCorrectAnswers / entry.totalQuestionsAnswered) * 100);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || '').join('') || 'AP';
}

function parseFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('popup-closed-by-user')) {
    return 'Cerraste la ventana de Google antes de iniciar sesión.';
  }
  if (raw.includes('popup-blocked')) {
    return 'Tu navegador bloqueó la ventana emergente de Google. Permítela e inténtalo de nuevo.';
  }
  if (raw.includes('Quota exceeded')) {
    return 'Se alcanzó la cuota diaria gratuita de la base de datos. Intenta mañana.';
  }
  if (raw.includes('permission') || raw.includes('insufficient')) {
    return 'No se pudo completar la acción por permisos de seguridad. Verifica tu sesión.';
  }
  return 'No se pudo conectar con la Tabla Global en este momento. Intenta de nuevo.';
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  profile,
  firebaseUser,
  authReady,
  onStartExam,
  onMergeRemoteProgress,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntryView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const localRank = getRankByQuestions(profile.totalQuestionsAnswered);

  const loadEntries = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const list = await fetchLeaderboardTopEntries();
      setEntries(list);
      setLastUpdated(
        new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }),
      );
    } catch (err) {
      setErrorMsg(parseFriendlyError(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const handleSyncNow = async (targetUser?: User) => {
    const activeUser = targetUser || firebaseUser;
    if (!activeUser) return;
    setIsSyncing(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const synced = await syncUserLeaderboardEntry(activeUser, profile);
      if (
        onMergeRemoteProgress &&
        (synced.totalQuestionsAnswered > profile.totalQuestionsAnswered ||
          synced.streakDays > (profile.streakDays || 1))
      ) {
        onMergeRemoteProgress(
          synced.totalQuestionsAnswered,
          synced.totalCorrectAnswers,
          synced.streakDays,
        );
      }
      await loadEntries();
      setStatusMsg('Tu rango quedó actualizado en la Tabla Global.');
    } catch (err) {
      setErrorMsg(parseFriendlyError(err));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsAuthBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const user = await signInWithGoogleForRanking();
      await handleSyncNow(user);
    } catch (err) {
      setErrorMsg(parseFriendlyError(err));
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await signOutFromRanking();
    } catch (err) {
      setErrorMsg(parseFriendlyError(err));
    }
  };

  const handleRemoveEntry = async () => {
    if (!firebaseUser) return;
    setIsRemoving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await removeUserLeaderboardEntry(firebaseUser);
      await loadEntries();
      setStatusMsg('Se retiró tu entrada de la Tabla Global.');
    } catch (err) {
      setErrorMsg(parseFriendlyError(err));
    } finally {
      setIsRemoving(false);
    }
  };

  const top10 = entries.slice(0, 10);
  const myPositionIndex = firebaseUser
    ? entries.findIndex((item) => item.userId === firebaseUser.uid)
    : -1;
  const myEntry = myPositionIndex >= 0 ? entries[myPositionIndex] : null;
  const podiumSlots = [0, 1, 2].map((idx) => top10[idx] || null);
  const allTenSlots = Array.from({ length: 10 }, (_, idx) => top10[idx] || null);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      {/* Header Banner */}
      <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-md border border-[#0284C7]/30 bg-[#0284C7]/10 px-2.5 py-1 text-xs font-semibold text-[#0284C7] dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              Clasificación mundial en tiempo real
            </div>
            <h1 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100 sm:text-4xl">
              Tabla Global · Top 10
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
              Los 10 estudiantes con mayor rango real en API STUDIOS, ordenados por nivel (1 al 50), preguntas respondidas, precisión y racha.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center lg:justify-end">
            <button
              type="button"
              onClick={() => void loadEntries()}
              disabled={isLoading}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Actualizar
            </button>

            {!authReady ? (
              <span className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-4 py-2 text-xs text-[#64748B] dark:text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Verificando sesión...
              </span>
            ) : !firebaseUser ? (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                disabled={isAuthBusy || isSyncing}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-60 transition-colors"
              >
                {isAuthBusy || isSyncing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                )}
                Entrar con Google y publicar mi rango
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleSyncNow()}
                  disabled={isSyncing}
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-60 transition-colors"
                >
                  {isSyncing ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Award className="h-4 w-4" aria-hidden="true" />
                  )}
                  Publicar / actualizar mi rango
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent px-3 py-2 text-xs font-medium text-[#475569] dark:text-slate-300 cursor-pointer hover:border-red-400 hover:text-red-500 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Salir
                </button>
              </>
            )}
          </div>
        </div>

        {/* User summary strip */}
        <div className="mt-6 flex flex-col justify-between gap-3 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 px-4 py-3.5 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#334155] dark:text-slate-300">
            <span className="font-semibold text-[#0F172A] dark:text-slate-100">
              Tu progreso actual: {profile.name}
            </span>
            <span className="tabular-nums text-[#0284C7] dark:text-sky-400 font-medium">
              Rango {localRank.level} · {localRank.name}
            </span>
            <span className="tabular-nums">{profile.totalQuestionsAnswered} preguntas</span>
            {firebaseUser && myPositionIndex >= 0 && (
              <span className="font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
                Puesto global actual: #{myPositionIndex + 1}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {firebaseUser && myEntry && (
              <button
                type="button"
                onClick={() => void handleRemoveEntry()}
                disabled={isRemoving}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] dark:text-slate-400 cursor-pointer hover:text-red-500 disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                {isRemoving ? 'Retirando...' : 'Quitarme del Top'}
              </button>
            )}
            <button
              type="button"
              onClick={onStartExam}
              className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
            >
              Subir de rango en exámenes →
            </button>
          </div>
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-[#FCA5A5] dark:border-red-900 bg-[#FEF2F2] dark:bg-red-950/40 px-4 py-2.5 text-xs text-[#991B1B] dark:text-red-200"
          >
            {errorMsg}
          </p>
        )}

        {statusMsg && (
          <p
            role="status"
            className="mt-4 rounded-lg border border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200"
          >
            {statusMsg}
          </p>
        )}
      </section>

      {/* Top 3 Podium */}
      <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {podiumSlots.map((entry, idx) => {
          const rankPos = idx + 1;
          const borderClass =
            rankPos === 1
              ? 'border-amber-400/70 dark:border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/20'
              : rankPos === 2
                ? 'border-slate-300 dark:border-slate-600 bg-[#FFFFFF] dark:bg-slate-900'
                : 'border-orange-300/70 dark:border-orange-500/40 bg-orange-50/40 dark:bg-orange-950/15';
          const iconColor =
            rankPos === 1
              ? 'text-amber-500'
              : rankPos === 2
                ? 'text-slate-400'
                : 'text-orange-500';
          const isMe = Boolean(firebaseUser && entry && entry.userId === firebaseUser.uid);

          return (
            <div
              key={rankPos}
              className={`flex flex-col justify-between rounded-xl border p-5 ${borderClass} ${
                isMe ? 'ring-2 ring-[#0284C7] dark:ring-sky-400' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[#0F172A] dark:text-slate-100 tabular-nums">
                  {rankPos === 1 ? (
                    <Crown className={`h-4 w-4 ${iconColor}`} aria-hidden="true" />
                  ) : (
                    <Medal className={`h-4 w-4 ${iconColor}`} aria-hidden="true" />
                  )}
                  Puesto #{rankPos}
                </span>
                {entry && (
                  <span className="rounded-md bg-[#0F172A] dark:bg-sky-600/90 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                    Nivel {entry.rankLevel}
                  </span>
                )}
              </div>

              {entry ? (
                <div className="mt-4 flex items-center gap-3">
                  <div
                    aria-hidden="true"
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] dark:bg-slate-800 font-display text-sm font-bold text-white"
                  >
                    {getInitials(entry.displayName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-base font-bold text-[#0F172A] dark:text-slate-100">
                      {entry.displayName}
                      {isMe && (
                        <span className="ml-2 text-xs font-medium text-[#0284C7] dark:text-sky-400">
                          (Tú)
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs font-medium text-[#0284C7] dark:text-sky-400">
                      {entry.rankName}
                    </p>
                    <p className="mt-1 text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                      {entry.totalQuestionsAnswered} preguntas · {getAccuracy(entry)}% precisión ·{' '}
                      {entry.streakDays}d racha
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 py-3 text-xs text-[#64748B] dark:text-slate-400">
                  Puesto disponible. Publica tu rango con Google para reclamar el #{rankPos}.
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Complete 1-to-10 Table */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-slate-800 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Ranking del #1 al #10
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              {top10.length > 0
                ? `${entries.length} ${entries.length === 1 ? 'jugador registrado' : 'jugadores registrados'}${lastUpdated ? ` · Actualizado ${lastUpdated}` : ''}`
                : 'Aún no hay jugadores publicados. Sé el #1 real en aparecer aquí.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-[#059669] dark:text-emerald-400" aria-hidden="true" />
            Solo datos públicos (sin correo ni datos privados)
          </span>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#475569] dark:text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-[#0284C7]" aria-hidden="true" />
            Cargando Tabla Global Top 10...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 text-xs font-semibold text-[#64748B] dark:text-slate-400">
                  <th className="w-20 px-6 py-3">#</th>
                  <th className="px-4 py-3">Persona</th>
                  <th className="px-4 py-3">Rango</th>
                  <th className="px-4 py-3 text-right">Nivel</th>
                  <th className="px-4 py-3 text-right">Preguntas</th>
                  <th className="px-4 py-3 text-right">Precisión</th>
                  <th className="px-6 py-3 text-right">Racha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {allTenSlots.map((entry, index) => {
                  const pos = index + 1;
                  const isMe = Boolean(firebaseUser && entry && entry.userId === firebaseUser.uid);

                  if (!entry) {
                    return (
                      <tr key={`empty-${pos}`} className="bg-[#FFFFFF] dark:bg-slate-900">
                        <td className="px-6 py-3.5 font-mono text-xs font-semibold text-[#94A3B8] dark:text-slate-600 tabular-nums">
                          #{pos}
                        </td>
                        <td
                          colSpan={6}
                          className="px-4 py-3.5 text-xs italic text-[#94A3B8] dark:text-slate-500"
                        >
                          Puesto #{pos} disponible — entra con Google y publica tu progreso para aparecer aquí.
                        </td>
                      </tr>
                    );
                  }

                  const badgeStyle =
                    pos === 1
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30'
                      : pos === 2
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                        : pos === 3
                          ? 'bg-orange-500/15 text-orange-600 dark:text-orange-300 border-orange-500/30'
                          : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700';

                  return (
                    <tr
                      key={entry.userId}
                      className={`transition-colors ${
                        isMe
                          ? 'bg-[#F0F9FF] dark:bg-sky-950/35'
                          : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex h-7 w-9 items-center justify-center rounded-md border font-mono text-xs font-bold tabular-nums ${badgeStyle}`}
                        >
                          #{pos}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            aria-hidden="true"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F172A] dark:bg-slate-800 font-display text-xs font-bold text-white"
                          >
                            {getInitials(entry.displayName)}
                          </div>
                          <div>
                            <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                              {entry.displayName}
                              {isMe && (
                                <span className="ml-2 text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                                  (Tú)
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                              {entry.rankGroup}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#0284C7] dark:text-sky-400">
                        {entry.rankName}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-[#0F172A] dark:text-slate-100 tabular-nums">
                        {entry.rankLevel} / 50
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-[#334155] dark:text-slate-300 tabular-nums">
                        {entry.totalQuestionsAnswered}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
                        {getAccuracy(entry)}%
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <span className="inline-flex items-center justify-end gap-1 font-mono text-xs text-[#475569] dark:text-slate-300 tabular-nums">
                          <Flame className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                          {entry.streakDays}d
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
