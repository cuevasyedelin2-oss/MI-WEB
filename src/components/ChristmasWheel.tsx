import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Clock,
  CreditCard,
  Film,
  Flame,
  Gift,
  Loader2,
  Plug,
  RotateCcw,
  Snowflake,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  UserProfile,
  WheelPrize,
  WheelSpinHistoryItem,
  WheelStatus,
} from '../types';

const WHEEL_CLIENT_ID_KEY = 'api_studios_wheel_client_id';
const VIDEO_CLIENT_ID_KEY = 'api_studios_video_cid_v1';

export interface WheelRewardMeta {
  trialPlan?: 'roblox_5' | 'video_7';
  trialToken?: string;
  trialExpiresAt?: number;
  bonusVideosAdded?: number;
  badgeId?: string;
  questionsAdded?: number;
  streakAdded?: number;
}

interface ActiveTrialInfo {
  token: string;
  expiresAt: number;
}

interface ChristmasWheelProps {
  profile: UserProfile;
  trialRoblox: ActiveTrialInfo | null;
  trialVideo: ActiveTrialInfo | null;
  onApplyReward: (
    prize: WheelPrize,
    usedFreeSpin: boolean,
    rewardMeta: WheelRewardMeta,
  ) => void;
  onOpenRoblox: () => void;
  onOpenVideos: () => void;
  onOpenProfile: () => void;
  onOpenLeaderboard: () => void;
}

function getOrCreateLocalClientId(storageKey: string, prefix: string): string {
  try {
    const existing = window.localStorage.getItem(storageKey);
    if (existing && /^[a-zA-Z0-9_\-]{8,64}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(storageKey, generated);
    return generated;
  } catch {
    return `${prefix}-mem-${Date.now()}`;
  }
}

function formatCountdown(targetMs: number, nowMs: number): string {
  const diff = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hrs = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function describeArcSlice(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const toRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(toRad(startDeg));
  const y1 = cy + r * Math.sin(toRad(startDeg));
  const x2 = cx + r * Math.cos(toRad(endDeg));
  const y2 = cy + r * Math.sin(toRad(endDeg));
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

function PrizeIcon({ kind, className }: { kind: WheelPrize['kind']; className?: string }) {
  switch (kind) {
    case 'questions':
      return <Trophy className={className} aria-hidden="true" />;
    case 'trial_roblox':
      return <Plug className={className} aria-hidden="true" />;
    case 'trial_video':
    case 'bonus_video':
      return <Film className={className} aria-hidden="true" />;
    case 'streak':
      return <Flame className={className} aria-hidden="true" />;
    case 'badge':
      return <Award className={className} aria-hidden="true" />;
    default:
      return <RotateCcw className={className} aria-hidden="true" />;
  }
}

export const ChristmasWheel: React.FC<ChristmasWheelProps> = ({
  profile,
  trialRoblox,
  trialVideo,
  onApplyReward,
  onOpenRoblox,
  onOpenVideos,
  onOpenProfile,
  onOpenLeaderboard,
}) => {
  const wheelClientId = useMemo(
    () => getOrCreateLocalClientId(WHEEL_CLIENT_ID_KEY, 'wheel'),
    [],
  );
  const videoClientId = useMemo(
    () => getOrCreateLocalClientId(VIDEO_CLIENT_ID_KEY, 'vidcid'),
    [],
  );

  const [status, setStatus] = useState<WheelStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [wonResult, setWonResult] = useState<{
    prize: WheelPrize;
    usedFreeSpin: boolean;
    rewardMeta: WheelRewardMeta;
  } | null>(null);
  const [showBurst, setShowBurst] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'info' | 'err' | 'ok'; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const spinTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);

  const requestHeaders = (extra?: Record<string, string>): Record<string, string> => ({
    'x-wheel-client-id': wheelClientId,
    'x-video-client-id': videoClientId,
    ...(extra || {}),
  });

  // Live 1s clock for daily free reset and active 1-hour trials
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) window.clearTimeout(spinTimerRef.current);
      if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  // Load status + verify Stripe return for ?billing=wheel_success / wheel_canceled
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const billingParam = params.get('billing');
        const returnSessionId = params.get('session_id');

        if (billingParam === 'wheel_canceled') {
          if (!cancelled) {
            setNotice({
              kind: 'info',
              text: 'Pago cancelado. No se realizó ningún cargo.',
            });
          }
          window.history.replaceState({}, '', window.location.pathname);
        }

        if (billingParam === 'wheel_success' && returnSessionId) {
          const verifyRes = await fetch('/api/wheel/verify-session', {
            method: 'POST',
            headers: requestHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ sessionId: returnSessionId }),
          });
          const verifyData = await verifyRes.json();
          if (!cancelled) {
            if (verifyRes.ok && verifyData.status) {
              setStatus(verifyData.status as WheelStatus);
              if (verifyData.credited) {
                setNotice({
                  kind: 'ok',
                  text: '¡Pago confirmado! Tienes 1 giro extra de $3 USD listo para usar.',
                });
              } else if (verifyData.alreadyRedeemed) {
                setNotice({
                  kind: 'info',
                  text: 'Este pago ya fue acreditado anteriormente.',
                });
              }
            } else {
              setNotice({
                kind: 'err',
                text: verifyData?.error || 'No se pudo confirmar tu pago de $3 USD.',
              });
            }
          }
          window.history.replaceState({}, '', window.location.pathname);
        }

        const res = await fetch('/api/wheel/status', { headers: requestHeaders() });
        const data = (await res.json()) as WheelStatus;
        if (!cancelled && res.ok) {
          setStatus(data);
        }
      } catch {
        if (!cancelled) {
          setNotice({
            kind: 'err',
            text: 'No se pudo cargar el estado de la ruleta. Intenta recargar la página.',
          });
        }
      } finally {
        if (!cancelled) setLoadingStatus(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wheelClientId, videoClientId]);

  const prizes = status?.prizes || [];
  const sliceCount = prizes.length || 8;
  const sliceAngle = 360 / sliceCount;
  const totalProbability = prizes.reduce((sum, p) => sum + p.probability, 0);

  const handleSpin = async () => {
    if (spinning || !status) return;
    if (!status.freeSpinAvailableToday && status.paidCreditsRemaining <= 0) {
      setNotice({
        kind: 'info',
        text: 'Ya usaste tu girada gratis de hoy. Compra un giro extra por $3 USD o vuelve mañana.',
      });
      return;
    }

    setNotice(null);
    setWonResult(null);
    setShowBurst(false);
    setSpinning(true);

    try {
      const res = await fetch('/api/wheel/spin', {
        method: 'POST',
        headers: requestHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ email: profile.email }),
      });
      const data = await res.json();
      if (data?.status) {
        setStatus(data.status as WheelStatus);
      }
      if (!res.ok) {
        setSpinning(false);
        setNotice({
          kind: 'err',
          text: data?.error || 'No se pudo girar la ruleta en este momento.',
        });
        return;
      }

      const prizeIndex = Number(data.prizeIndex);
      const prize = data.prize as WheelPrize;
      const usedFreeSpin = Boolean(data.usedFreeSpin);
      const rewardMeta = (data.rewardMeta || {}) as WheelRewardMeta;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      // Align slice center under top pointer (0 deg)
      const sliceCenterDeg = prizeIndex * sliceAngle + sliceAngle / 2;
      const targetMod = (360 - sliceCenterDeg + 360) % 360;
      const spinTurns = prefersReduced ? 1 : 6;
      setRotationDeg((prev) => {
        const currentMod = ((prev % 360) + 360) % 360;
        const delta = (targetMod - currentMod + 360) % 360;
        return prev + spinTurns * 360 + delta;
      });

      const animMs = prefersReduced ? 350 : 4600;
      spinTimerRef.current = window.setTimeout(() => {
        setSpinning(false);
        setWonResult({ prize, usedFreeSpin, rewardMeta });
        onApplyReward(prize, usedFreeSpin, rewardMeta);
        if (!prefersReduced && prize.kind !== 'none') {
          setShowBurst(true);
          burstTimerRef.current = window.setTimeout(() => setShowBurst(false), 2600);
        }
      }, animMs);
    } catch {
      setSpinning(false);
      setNotice({
        kind: 'err',
        text: 'Error de conexión al girar la ruleta. Intenta de nuevo.',
      });
    }
  };

  const handleBuyExtraSpin = async () => {
    setNotice(null);
    setCheckoutLoading(true);
    try {
      const res = await fetch('/api/wheel/create-checkout-session', {
        method: 'POST',
        headers: requestHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ email: profile.email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({
          kind: 'err',
          text: data?.error || 'No se pudo iniciar el pago de $3 USD.',
        });
        return;
      }
      if (typeof data.checkoutUrl === 'string' && data.checkoutUrl.startsWith('https://')) {
        window.location.assign(data.checkoutUrl);
      } else {
        setNotice({ kind: 'err', text: 'No se recibió un enlace válido de Stripe.' });
      }
    } catch {
      setNotice({
        kind: 'err',
        text: 'No se pudo conectar con Stripe en este momento.',
      });
    } finally {
      setCheckoutLoading(false);
    }
  };

  const nextResetMs = status?.nextFreeResetIso ? Date.parse(status.nextFreeResetIso) : 0;
  const resetCountdown = nextResetMs > nowMs ? formatCountdown(nextResetMs, nowMs) : '00:00:00';
  const canSpinNow = Boolean(
    status && (status.freeSpinAvailableToday || status.paidCreditsRemaining > 0),
  );
  const wheelHistory: WheelSpinHistoryItem[] = profile.wheelHistory || [];
  const activeRobloxTrial = trialRoblox && trialRoblox.expiresAt > nowMs ? trialRoblox : null;
  const activeVideoTrial = trialVideo && trialVideo.expiresAt > nowMs ? trialVideo : null;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      {/* Header banner */}
      <section className="mb-8 rounded-2xl border border-amber-400/35 bg-[#FFFFFF] dark:bg-[#0F172A]/95 p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-amber-600 dark:text-amber-300">
              <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
              Edición Especial de Navidad
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              Ruleta de Navidad
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#475569] dark:text-slate-300">
              Recibes <strong>1 girada GRATIS cada día</strong>. Los giros adicionales cuestan{' '}
              <strong>$3 USD</strong> vía Stripe. Cada premio tiene probabilidad real verificada
              en el servidor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 px-4 py-2.5 text-xs">
              <p className="text-[#64748B] dark:text-slate-400">Giro gratis diario</p>
              <p className="mt-0.5 font-display text-sm font-bold text-[#0F172A] dark:text-white tabular-nums">
                {loadingStatus ? (
                  'Cargando…'
                ) : status?.freeSpinAvailableToday ? (
                  <span className="text-emerald-600 dark:text-emerald-400">Disponible hoy</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {resetCountdown}
                  </span>
                )}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 px-4 py-2.5 text-xs">
              <p className="text-[#64748B] dark:text-slate-400">Giros extra ($3)</p>
              <p className="mt-0.5 font-display text-sm font-bold text-[#0284C7] dark:text-sky-300 tabular-nums">
                {status?.paidCreditsRemaining ?? 0}
              </p>
            </div>
          </div>
        </div>

        {(activeRobloxTrial || activeVideoTrial) && (
          <div className="mt-4 flex flex-wrap gap-2.5 border-t border-[#E2E8F0] dark:border-slate-800 pt-4">
            {activeRobloxTrial && (
              <button
                type="button"
                onClick={onOpenRoblox}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer hover:bg-emerald-500/20"
              >
                <Plug className="h-3.5 w-3.5" aria-hidden="true" />
                Roblox Pro gratis ·{' '}
                <span className="font-mono tabular-nums">
                  {formatCountdown(activeRobloxTrial.expiresAt, nowMs)}
                </span>
              </button>
            )}
            {activeVideoTrial && (
              <button
                type="button"
                onClick={onOpenVideos}
                className="inline-flex items-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer hover:bg-indigo-500/20"
              >
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
                Videos IA gratis ·{' '}
                <span className="font-mono tabular-nums">
                  {formatCountdown(activeVideoTrial.expiresAt, nowMs)}
                </span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Interactive Wheel */}
        <section className="relative rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-[#0F172A] p-6 sm:p-8 lg:col-span-6 flex flex-col items-center">
          {showBurst && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden rounded-2xl"
            >
              <Sparkles className="h-44 w-44 text-amber-300/60 animate-ping" />
            </div>
          )}

          {/* Pointer + Wheel */}
          <div className="relative mx-auto w-full max-w-[380px] aspect-square flex items-center justify-center">
            {/* Top pointer arrow */}
            <div
              aria-hidden="true"
              className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]"
            >
              <div className="h-0 w-0 border-l-[15px] border-r-[15px] border-t-[26px] border-l-transparent border-r-transparent border-t-amber-400" />
            </div>

            <div
              className="h-full w-full rounded-full p-2.5 shadow-[0_18px_50px_rgba(2,132,199,0.22)]"
              style={{
                background:
                  'conic-gradient(from 0deg, #b45309, #f59e0b, #fde68a, #d97706, #92400e, #f59e0b, #fde68a, #b45309)',
              }}
            >
              <svg
                viewBox="0 0 360 360"
                className="h-full w-full rounded-full bg-[#091324]"
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  transition: spinning
                    ? 'transform 4.5s cubic-bezier(0.12, 0.85, 0.14, 1)'
                    : 'none',
                }}
                role="img"
                aria-label="Ruleta de Navidad con 8 premios y probabilidades reales"
              >
                {prizes.map((prize, idx) => {
                  const start = idx * sliceAngle;
                  const end = (idx + 1) * sliceAngle;
                  const mid = start + sliceAngle / 2;
                  const midRad = ((mid - 90) * Math.PI) / 180;
                  const labelRadius = 112;
                  const lx = 180 + labelRadius * Math.cos(midRad);
                  const ly = 180 + labelRadius * Math.sin(midRad);
                  const textRotate = mid > 180 ? mid + 90 : mid - 90;

                  return (
                    <g key={prize.id}>
                      <path
                        d={describeArcSlice(180, 180, 168, start, end)}
                        fill={prize.color}
                        stroke="#0B1220"
                        strokeWidth="2.5"
                      />
                      <g transform={`translate(${lx.toFixed(1)}, ${ly.toFixed(1)}) rotate(${textRotate.toFixed(1)})`}>
                        <text
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="#FFFFFF"
                          fontSize="12"
                          fontWeight="700"
                          className="select-none"
                          style={{ textShadow: '0 1px 3px rgba(0,0,0,0.65)' }}
                        >
                          {prize.shortLabel}
                        </text>
                        <text
                          y="14"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="#FEF3C7"
                          fontSize="10"
                          fontWeight="700"
                          className="select-none"
                          style={{ textShadow: '0 1px 3px rgba(0,0,0,0.65)' }}
                        >
                          {prize.probability}%
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* Decorative golden rim dots */}
                {Array.from({ length: 16 }, (_, i) => {
                  const ang = ((i * 22.5 - 90) * Math.PI) / 180;
                  const dx = 180 + 171 * Math.cos(ang);
                  const dy = 180 + 171 * Math.sin(ang);
                  return (
                    <circle
                      key={i}
                      cx={dx.toFixed(1)}
                      cy={dy.toFixed(1)}
                      r="3.2"
                      fill={i % 2 === 0 ? '#FEF3C7' : '#F59E0B'}
                    />
                  );
                })}

                {/* Center Hub */}
                <circle cx="180" cy="180" r="32" fill="#0B1220" stroke="#F59E0B" strokeWidth="4" />
                <text
                  x="180"
                  y="181"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#FDE68A"
                  fontSize="11"
                  fontWeight="800"
                  letterSpacing="0.08em"
                >
                  API
                </text>
              </svg>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-7 flex w-full max-w-sm flex-col gap-2.5">
            <button
              type="button"
              disabled={loadingStatus || spinning || !canSpinNow}
              onClick={handleSpin}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 via-amber-500 to-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg cursor-pointer hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {spinning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Girando la ruleta…
                </>
              ) : status?.freeSpinAvailableToday ? (
                <>
                  <Gift className="h-4 w-4" aria-hidden="true" />
                  Girar GRATIS (1 hoy)
                </>
              ) : (status?.paidCreditsRemaining || 0) > 0 ? (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Usar giro pagado ({status?.paidCreditsRemaining})
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Gratis de nuevo en {resetCountdown}
                </>
              )}
            </button>

            <button
              type="button"
              disabled={checkoutLoading || spinning}
              onClick={handleBuyExtraSpin}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-400/10 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-200 cursor-pointer hover:bg-amber-400/20 disabled:opacity-55 transition-colors"
            >
              {checkoutLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Abriendo Stripe…
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  Comprar giro extra · $3 USD
                </>
              )}
            </button>
          </div>

          {status && !status.stripeConfigured && (
            <p className="mt-3 max-w-sm rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-center text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
              Para activar el cobro real de $3 USD agrega{' '}
              <span className="font-mono">STRIPE_SECRET_KEY</span> en{' '}
              <strong>Settings → Secrets</strong>. Tu girada gratis diaria ya funciona.
            </p>
          )}

          {notice && (
            <p
              className={`mt-3 w-full max-w-sm rounded-lg border px-3 py-2 text-xs text-center ${
                notice.kind === 'ok'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : notice.kind === 'err'
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    : 'border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-200'
              }`}
            >
              {notice.text}
            </p>
          )}

          {/* Result card */}
          {wonResult && (
            <div className="mt-5 w-full rounded-xl border border-amber-400/50 bg-[#FFFBEB] dark:bg-amber-950/30 p-4">
              <div className="flex items-start gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"
                  style={{ backgroundColor: wonResult.prize.color }}
                >
                  <PrizeIcon kind={wonResult.prize.kind} className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    {wonResult.prize.kind === 'none' ? 'Resultado del giro' : '¡Premio ganado!'} ·{' '}
                    {wonResult.prize.probability}% prob.
                  </p>
                  <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                    {wonResult.prize.label}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-300">
                    {wonResult.prize.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {wonResult.prize.kind === 'trial_roblox' && (
                      <button
                        type="button"
                        onClick={onOpenRoblox}
                        className="rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1]"
                      >
                        Abrir Roblox Studio
                      </button>
                    )}
                    {(wonResult.prize.kind === 'trial_video' ||
                      wonResult.prize.kind === 'bonus_video') && (
                      <button
                        type="button"
                        onClick={onOpenVideos}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-indigo-500"
                      >
                        Abrir Videos IA
                      </button>
                    )}
                    {(wonResult.prize.kind === 'questions' ||
                      wonResult.prize.kind === 'streak') && (
                      <button
                        type="button"
                        onClick={onOpenLeaderboard}
                        className="rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1]"
                      >
                        Ver Top 10 Global
                      </button>
                    )}
                    {wonResult.prize.kind === 'badge' && (
                      <button
                        type="button"
                        onClick={onOpenProfile}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-amber-500"
                      >
                        Ver insignia en Perfil
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right: Transparent Odds Table + History */}
        <div className="flex flex-col gap-6 lg:col-span-6">
          <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-[#0F172A] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                  Tabla de probabilidades
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  El servidor sortea cada giro de forma aleatoria y transparente.
                </p>
              </div>
              <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                Total: {totalProbability || 100}%
              </span>
            </div>

            {loadingStatus ? (
              <div className="flex items-center justify-center py-10 text-xs text-[#64748B] dark:text-slate-400">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Cargando premios y probabilidades…
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {(() => {
                  const maxProb = Math.max(...prizes.map((p) => p.probability), 1);
                  return prizes.map((prize) => {
                    const rarity =
                      prize.kind === 'none'
                        ? 'Común'
                        : prize.probability <= 3
                          ? 'Legendario'
                          : prize.probability <= 6
                            ? 'Raro'
                            : prize.probability <= 12
                              ? 'Poco común'
                              : 'Común';
                    return (
                      <div
                        key={prize.id}
                        className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/70 p-3"
                      >
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: prize.color }}
                        >
                          <PrizeIcon kind={prize.kind} className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold text-[#0F172A] dark:text-white">
                              {prize.label}
                            </p>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] font-medium text-[#64748B] dark:text-slate-400">
                                {rarity}
                              </span>
                              <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-300 tabular-nums">
                                {prize.probability}%
                              </span>
                            </div>
                          </div>
                          <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                            {prize.description}
                          </p>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-slate-800">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(4, (prize.probability / maxProb) * 100)}%`,
                                backgroundColor: prize.color,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </section>

          {/* Spin History */}
          <section className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-[#0F172A] p-6">
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
              Tu historial reciente ({wheelHistory.length})
            </h2>
            {wheelHistory.length === 0 ? (
              <p className="mt-2 text-xs text-[#64748B] dark:text-slate-400">
                Aún no has girado la ruleta. ¡Usa tu girada gratis de hoy para estrenarla!
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#E2E8F0] dark:divide-slate-800">
                {wheelHistory.slice(0, 8).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#0F172A] dark:text-slate-100">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                        {new Date(item.wonAt).toLocaleString('es')} · {item.probability}% prob.
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        item.usedFreeSpin
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {item.usedFreeSpin ? 'Gratis' : '$3 USD'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
