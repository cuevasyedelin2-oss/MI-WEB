import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CreditCard,
  Download,
  Film,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  GeneratedVideoProject,
  VideoAspectRatio,
  VideoQuotaStatus,
  VideoVisualStyle,
} from '../types';
import {
  computeSceneTimings,
  recordProjectToWebm,
  renderVideoFrame,
} from '../lib/videoCanvasRenderer';

interface VideoStudioPanelProps {
  userEmail: string;
  trialEntitlementToken?: string | null;
}

const VIDEO_CLIENT_ID_KEY = 'api_studios_video_cid_v1';

function getOrCreateVideoClientId(): string {
  try {
    const existing = window.localStorage.getItem(VIDEO_CLIENT_ID_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{8,64}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `vidcid-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VIDEO_CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return `vidcid-mem-${Date.now()}`;
  }
}

const QUICK_TOPICS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Espacio',
    prompt: 'Tres datos increíbles sobre los agujeros negros que casi nadie conoce.',
  },
  {
    label: 'Programación',
    prompt: 'Por qué aprender a programar hoy te abre puertas para crear apps y juegos propios.',
  },
  {
    label: 'Roblox Studio',
    prompt: 'Cómo crear tu primer mapa épico en Roblox Studio en menos de 10 minutos.',
  },
  {
    label: 'IA en 2026',
    prompt: 'Cómo la inteligencia artificial ayuda a creadores independientes a producir más rápido.',
  },
  {
    label: 'Navidad',
    prompt: 'Un mensaje cálido y cinematográfico de Navidad para celebrar con la comunidad de API STUDIOS.',
  },
];

const VOICE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'Kore', label: 'Kore (clara)' },
  { value: 'Puck', label: 'Puck (dinámica)' },
  { value: 'Charon', label: 'Charon (grave)' },
  { value: 'Fenrir', label: 'Fenrir (intensa)' },
  { value: 'Zephyr', label: 'Zephyr (suave)' },
];

const STYLE_OPTIONS: Array<{ value: VideoVisualStyle; label: string }> = [
  { value: 'cinematografico', label: 'Cinematográfico' },
  { value: 'neon', label: 'Neón' },
  { value: 'minimalista', label: 'Minimalista' },
  { value: 'calido', label: 'Cálido' },
];

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechCtor(): (new () => SpeechRecLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function base64ToBlobUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const VideoStudioPanel: React.FC<VideoStudioPanelProps> = ({
  userEmail,
  trialEntitlementToken = null,
}) => {
  const clientId = useMemo(() => getOrCreateVideoClientId(), []);

  // Signed $7/mo entitlement stays strictly in React memory
  const [entitlementToken, setEntitlementToken] = useState<string | null>(null);
  const [quota, setQuota] = useState<VideoQuotaStatus | null>(null);
  const [billingMessage, setBillingMessage] = useState<string | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  // Generation form
  const [topic, setTopic] = useState('');
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [visualStyle, setVisualStyle] = useState<VideoVisualStyle>('cinematografico');
  const [voiceName, setVoiceName] = useState('Kore');
  const [isListening, setIsListening] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ttsWarning, setTtsWarning] = useState<string | null>(null);

  // Generated projects & playback
  const [projects, setProjects] = useState<GeneratedVideoProject[]>([]);
  const [activeProject, setActiveProject] = useState<GeneratedVideoProject | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioDurationSec, setAudioDurationSec] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);

  // Export state
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const startWallRef = useRef<number>(0);
  const startOffsetRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecLike | null>(null);

  const effectiveToken = entitlementToken || trialEntitlementToken || null;
  const usingWheelTrial = Boolean(!entitlementToken && trialEntitlementToken);

  const reqHeaders = (extra?: Record<string, string>): Record<string, string> => {
    const headers: Record<string, string> = {
      'x-video-client-id': clientId,
      ...(extra || {}),
    };
    if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;
    return headers;
  };

  // Load server-side quota + verify Stripe return if ?billing=video_success
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const billingParam = params.get('billing');
        const returnSessionId = params.get('session_id');

        if (billingParam === 'video_canceled') {
          setBillingMessage('Pago cancelado. No se realizó ningún cargo.');
          window.history.replaceState({}, '', window.location.pathname);
        }

        if (billingParam === 'video_success' && returnSessionId) {
          const verifyRes = await fetch('/api/video/verify-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: returnSessionId }),
          });
          const verifyData = await verifyRes.json();
          if (!cancelled) {
            if (verifyRes.ok && verifyData.entitlementToken) {
              setEntitlementToken(verifyData.entitlementToken);
              setBillingMessage('Plan de $7 USD/mes activo: tienes hasta 4 videos por día.');
            } else {
              setBillingMessage(verifyData?.error || 'No se pudo confirmar tu suscripción.');
            }
          }
          window.history.replaceState({}, '', window.location.pathname);
        }

        const res = await fetch('/api/video/status', { headers: reqHeaders() });
        const data = (await res.json()) as VideoQuotaStatus;
        if (!cancelled && res.ok) setQuota(data);
      } catch {
        // Keep quota null on transient failure
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [effectiveToken, clientId]);

  // Build Blob URL whenever activeProject audio changes
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTimeSec(0);
    setAudioDurationSec(null);

    if (!activeProject?.narratorAudioBase64) {
      setAudioUrl(null);
      return;
    }

    let createdUrl = '';
    try {
      createdUrl = base64ToBlobUrl(
        activeProject.narratorAudioBase64,
        activeProject.narratorMimeType || 'audio/wav',
      );
      setAudioUrl(createdUrl);
    } catch {
      setAudioUrl(null);
    }

    return () => {
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activeProject]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
    };
  }, []);

  const timeline = useMemo(() => {
    if (!activeProject) return null;
    return computeSceneTimings(activeProject, audioDurationSec);
  }, [activeProject, audioDurationSec]);

  // Draw current frame whenever time or project updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeProject || !timeline) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = activeProject.aspectRatio === '9:16' ? 720 : 1280;
    const h = activeProject.aspectRatio === '9:16' ? 1280 : 720;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    renderVideoFrame(ctx, w, h, activeProject, timeline.timings, currentTimeSec, timeline.totalDurationSec);
  }, [activeProject, timeline, currentTimeSec]);

  // Smooth playback loop (audio clock when present, wall clock otherwise)
  useEffect(() => {
    if (!isPlaying || !activeProject || !timeline) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    startWallRef.current = performance.now();
    startOffsetRef.current = currentTimeSec;

    const loop = () => {
      const audioEl = audioRef.current;
      let nextTime: number;
      if (audioUrl && audioEl && !audioEl.paused) {
        nextTime = audioEl.currentTime;
      } else {
        nextTime = startOffsetRef.current + (performance.now() - startWallRef.current) / 1000;
      }

      if (nextTime >= timeline.totalDurationSec) {
        setCurrentTimeSec(timeline.totalDurationSec);
        setIsPlaying(false);
        return;
      }

      setCurrentTimeSec(nextTime);
      rafRef.current = window.requestAnimationFrame(loop);
    };
    rafRef.current = window.requestAnimationFrame(loop);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, activeProject, timeline, audioUrl]);

  const handleTogglePlay = async () => {
    if (!activeProject || !timeline) return;
    const audioEl = audioRef.current;

    if (isPlaying) {
      audioEl?.pause();
      setIsPlaying(false);
      return;
    }

    const restart = currentTimeSec >= timeline.totalDurationSec - 0.15;
    const targetSec = restart ? 0 : currentTimeSec;
    if (restart) setCurrentTimeSec(0);

    if (audioUrl && audioEl) {
      audioEl.currentTime = targetSec;
      audioEl.muted = isMuted;
      try {
        await audioEl.play();
      } catch {
        // Fallback to visual timer if browser blocked autoplay
      }
    }
    setIsPlaying(true);
  };

  const handleReplay = async () => {
    if (!activeProject) return;
    setCurrentTimeSec(0);
    const audioEl = audioRef.current;
    if (audioUrl && audioEl) {
      audioEl.currentTime = 0;
      audioEl.muted = isMuted;
      try {
        await audioEl.play();
      } catch {
        // Fallback silently
      }
    }
    setIsPlaying(true);
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (audioRef.current) audioRef.current.muted = next;
  };

  const handleToggleVoice = () => {
    setErrorMsg(null);
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      return;
    }

    const SpeechCtor = getSpeechCtor();
    if (!SpeechCtor) {
      setErrorMsg('Tu navegador no admite dictado por voz. Escribe tu idea.');
      return;
    }

    try {
      const rec = new SpeechCtor();
      rec.lang = 'es-ES';
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const text = ev.results[0]?.[0]?.transcript?.trim();
        if (text) setTopic((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
      };
      rec.onerror = () => {
        setIsListening(false);
        setErrorMsg('No se pudo escuchar el micrófono.');
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setErrorMsg('No se pudo activar el micrófono.');
    }
  };

  const handleSubscribe = async () => {
    setBillingMessage(null);
    setErrorMsg(null);
    setCheckoutLoading(true);
    try {
      const res = await fetch('/api/video/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBillingMessage(data?.error || 'No se pudo abrir Stripe.');
        return;
      }
      if (typeof data.checkoutUrl === 'string' && data.checkoutUrl.startsWith('https://')) {
        window.location.assign(data.checkoutUrl);
      } else {
        setBillingMessage('Enlace de Stripe inválido.');
      }
    } catch {
      setBillingMessage('No se pudo conectar con Stripe.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleManagePortal = async () => {
    if (!entitlementToken) return;
    setBillingMessage(null);
    setCheckoutLoading(true);
    try {
      const res = await fetch('/api/billing/create-portal-session', {
        method: 'POST',
        headers: { Authorization: `Bearer ${entitlementToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setBillingMessage(data?.error || 'No se pudo abrir el portal de Stripe.');
        return;
      }
      if (typeof data.portalUrl === 'string' && data.portalUrl.startsWith('https://')) {
        window.location.assign(data.portalUrl);
      } else {
        setBillingMessage('Enlace de Stripe inválido.');
      }
    } catch {
      setBillingMessage('No se pudo conectar con Stripe.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleCreateVideo = async () => {
    if (topic.trim().length < 4) {
      setErrorMsg('Escribe o dicta la idea de tu video (mínimo 4 caracteres).');
      return;
    }
    setErrorMsg(null);
    setTtsWarning(null);
    setExportNotice(null);
    setGenerating(true);

    try {
      const res = await fetch('/api/video/create', {
        method: 'POST',
        headers: reqHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          topic: topic.trim(),
          aspectRatio,
          visualStyle,
          voiceName,
        }),
      });
      const data = await res.json();
      if (data?.quota) setQuota(data.quota as VideoQuotaStatus);
      if (!res.ok) {
        throw new Error(data?.error || 'No se pudo crear el video.');
      }

      const created = data.video as GeneratedVideoProject;
      setActiveProject(created);
      setProjects((prev) => [created, ...prev].slice(0, 8));
      if (data.ttsWarning) setTtsWarning(String(data.ttsWarning));
      setExportNotice('Video listo con escenas, subtítulos y narración.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al crear el video.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadWebm = async () => {
    if (!activeProject || exporting) return;
    setErrorMsg(null);
    setExportNotice(null);
    setExporting(true);
    setExportProgress(0);
    audioRef.current?.pause();
    setIsPlaying(false);

    try {
      const { blob, filename } = await recordProjectToWebm(activeProject, (pct) => {
        setExportProgress(pct);
      });
      downloadBlob(blob, filename);
      setExportNotice(`Descargado ${filename}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo exportar el video.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadAudio = () => {
    if (!activeProject?.narratorAudioBase64) return;
    const binary = atob(activeProject.narratorAudioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: activeProject.narratorMimeType || 'audio/wav' });
    downloadBlob(blob, `narracion-${activeProject.id}.wav`);
    setExportNotice('Audio del narrador (.wav) descargado.');
  };

  const canGenerate = quota ? quota.canGenerate : true;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[380px_1fr] items-start">
      {/* Left Column: Quota/Plan + Creation Form */}
      <aside className="flex flex-col gap-4">
        <section className="rounded-xl border border-sky-500/40 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0284C7] dark:text-sky-400">
                Videos IA con narrador
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-[#0F172A] dark:text-white">
                {usingWheelTrial
                  ? 'Prueba Gratis · 1 Hora'
                  : quota?.subscribed
                    ? 'Plan Mensual Activo'
                    : '2 Videos Gratis'}
              </h2>
            </div>
            <div className="text-right shrink-0">
              <p className="font-display text-2xl font-bold tabular-nums text-[#0F172A] dark:text-white">
                $7
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                USD / mes
              </p>
            </div>
          </div>

          {quota && (
            <div className="mt-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                <span>
                  {quota.subscribed
                    ? 'Videos disponibles hoy'
                    : 'Videos gratis restantes'}
                </span>
                <span className="text-[#0284C7] dark:text-sky-400">
                  {quota.subscribed
                    ? `${quota.paidRemainingToday} / ${quota.paidDailyLimit}`
                    : `${quota.freeRemaining} / ${quota.freeLimit}`}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-slate-800">
                <div
                  className="h-full bg-[#0284C7] transition-all"
                  style={{
                    width: `${
                      quota.subscribed
                        ? (quota.paidRemainingToday / quota.paidDailyLimit) * 100
                        : (quota.freeRemaining / quota.freeLimit) * 100
                    }%`,
                  }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
                {quota.subscribed
                  ? 'Tu suscripción de $7 USD/mes incluye hasta 4 videos por día con narrador IA.'
                  : 'Los primeros 2 videos son gratis. Luego $7 USD/mes para crear hasta 4 videos al día.'}
              </p>
            </div>
          )}

          {!quota?.subscribed ? (
            <button
              type="button"
              disabled={checkoutLoading}
              onClick={handleSubscribe}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F172A] dark:bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer hover:bg-[#1E293B] dark:hover:bg-sky-500 disabled:opacity-60 transition-colors"
            >
              {checkoutLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Abriendo Stripe…
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  Suscribirse por $7 USD / mes
                </>
              )}
            </button>
          ) : (
            entitlementToken && (
              <button
                type="button"
                disabled={checkoutLoading}
                onClick={() => void handleManagePortal()}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] disabled:opacity-60 transition-colors"
              >
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                Gestionar o cancelar en Stripe
              </button>
            )
          )}

          {quota && !quota.stripeConfigured && (
            <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
              Para cobrar $7 USD/mes con Stripe solo agrega{' '}
              <span className="font-mono">STRIPE_SECRET_KEY</span> en{' '}
              <strong>Settings → Secrets</strong> (el precio se crea automáticamente;{' '}
              <span className="font-mono">STRIPE_PRICE_ID_VIDEO_7</span> es opcional).
            </p>
          )}

          {billingMessage && (
            <p className="mt-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-900 dark:text-sky-200">
              {billingMessage}
            </p>
          )}
        </section>

        {/* Creation Form */}
        <section className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <Film className="h-4 w-4 text-[#0284C7] dark:text-sky-400" aria-hidden="true" />
              Guion e idea del video
            </h3>
            <button
              type="button"
              onClick={handleToggleVoice}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                isListening
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#0284C7]/15 text-[#0284C7] dark:text-sky-300 hover:bg-[#0284C7]/25'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Parar
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  Dictar
                </>
              )}
            </button>
          </div>

          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            rows={3}
            placeholder="Ej: Explica en 5 escenas cómo funciona un servidor web para principiantes..."
            className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/25 resize-none"
          />

          <div className="flex flex-wrap gap-1.5">
            {QUICK_TOPICS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setTopic(item.prompt)}
                className="rounded-md border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-[#334155] dark:text-slate-200 cursor-pointer hover:border-[#0284C7]"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#475569] dark:text-slate-300">
                Formato
              </label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as VideoAspectRatio)}
                className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-[#0F172A] dark:text-slate-100"
              >
                <option value="16:9">16:9 (YouTube)</option>
                <option value="9:16">9:16 (TikTok / Reels)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#475569] dark:text-slate-300">
                Estilo visual
              </label>
              <select
                value={visualStyle}
                onChange={(e) => setVisualStyle(e.target.value as VideoVisualStyle)}
                className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-[#0F172A] dark:text-slate-100"
              >
                {STYLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#475569] dark:text-slate-300">
              Voz del narrador IA (Español)
            </label>
            <select
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-[#0F172A] dark:text-slate-100"
            >
              {VOICE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={generating || !canGenerate}
            onClick={handleCreateVideo}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-55 disabled:cursor-not-allowed transition-colors"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Creando video y narrador…
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                Crear video con narrador IA
              </>
            )}
          </button>

          {!canGenerate && quota?.reasonIfBlocked && (
            <p className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              {quota.reasonIfBlocked}
            </p>
          )}

          {errorMsg && (
            <p className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </p>
          )}

          {ttsWarning && (
            <p className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              {ttsWarning}
            </p>
          )}

          <p className="text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
            Modo animado con escenas, subtítulos dinámicos y voz real de narrador IA, listo para descargar en <span className="font-mono">.webm</span> y subir a redes.
          </p>
        </section>

        {projects.length > 0 && (
          <section className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="mb-2 text-xs font-semibold text-[#334155] dark:text-slate-200">
              Videos creados en esta sesión ({projects.length})
            </p>
            <div className="space-y-1.5">
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveProject(p)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs cursor-pointer transition-colors ${
                    activeProject?.id === p.id
                      ? 'border-[#0284C7] bg-[#0284C7]/10 text-[#0F172A] dark:text-white'
                      : 'border-[#E2E8F0] dark:border-slate-800 text-[#475569] dark:text-slate-300 hover:border-[#0284C7]/50'
                  }`}
                >
                  <span className="truncate font-medium">{p.title}</span>
                  <span className="text-[11px] text-[#64748B] shrink-0">
                    {p.aspectRatio}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </aside>

      {/* Right Column: Live Video Canvas Preview + Audio Sync + Export */}
      <section className="flex flex-col gap-4">
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          {!activeProject ? (
            <div className="flex min-h-[380px] flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-[#0B1220] p-8 text-center">
              <Film className="h-10 w-10 text-sky-400" aria-hidden="true" />
              <h3 className="mt-3 font-display text-lg font-bold text-white">
                Tu estudio de video con narrador IA
              </h3>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-300">
                Escribe o dicta una idea a la izquierda. La IA creará 5 escenas
                animadas con subtítulos, narración real en español y descarga en{' '}
                <span className="font-mono">.webm</span>.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {audioUrl && (
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  muted={isMuted}
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration;
                    if (Number.isFinite(dur) && dur > 0) setAudioDurationSec(dur);
                  }}
                  onEnded={() => setIsPlaying(false)}
                  className="hidden"
                />
              )}

              <div className="flex items-center justify-center rounded-xl bg-[#060A14] p-2 border border-slate-800">
                <canvas
                  ref={canvasRef}
                  className={`rounded-lg ${
                    activeProject.aspectRatio === '9:16'
                      ? 'max-h-[520px] w-auto'
                      : 'w-full max-h-[440px] object-contain'
                  }`}
                />
              </div>

              {/* Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1]"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        Pausar
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Reproducir
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleReplay}
                    aria-label="Reiniciar video"
                    className="inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-slate-700 p-2 text-[#334155] dark:text-slate-200 cursor-pointer hover:border-[#0284C7]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {audioUrl && (
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={isMuted ? 'Activar sonido' : 'Silenciar'}
                      className="inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-slate-700 p-2 text-[#334155] dark:text-slate-200 cursor-pointer hover:border-[#0284C7]"
                    >
                      {isMuted ? (
                        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  )}
                  <span className="ml-1 font-mono text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                    {currentTimeSec.toFixed(1)}s /{' '}
                    {(timeline?.totalDurationSec || 0).toFixed(1)}s
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeProject.narratorAudioBase64 && (
                    <button
                      type="button"
                      onClick={handleDownloadAudio}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 px-3 py-2 text-xs font-semibold text-[#334155] dark:text-slate-200 cursor-pointer hover:border-[#0284C7]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Audio .WAV
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleDownloadWebm}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] dark:bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#1E293B] dark:hover:bg-sky-500 disabled:opacity-60"
                  >
                    {exporting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        Exportando {exportProgress}%
                      </>
                    ) : (
                      <>
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Descargar .WEBM
                      </>
                    )}
                  </button>
                </div>
              </div>

              {timeline && (
                <input
                  type="range"
                  min={0}
                  max={timeline.totalDurationSec}
                  step={0.05}
                  value={Math.min(currentTimeSec, timeline.totalDurationSec)}
                  onChange={(e) => {
                    const nextSec = Number(e.target.value);
                    setCurrentTimeSec(nextSec);
                    if (audioRef.current && audioUrl) audioRef.current.currentTime = nextSec;
                  }}
                  aria-label="Línea de tiempo del video"
                  className="w-full accent-[#0284C7]"
                />
              )}

              {exportNotice && (
                <p className="rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs text-sky-900 dark:text-sky-200">
                  {exportNotice}
                </p>
              )}

              {/* Scene Breakdown */}
              <div className="border-t border-[#E2E8F0] dark:border-slate-800 pt-4">
                <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-white mb-2.5">
                  Escenas y guion del narrador ({activeProject.title})
                </h3>
                <div className="space-y-2">
                  {activeProject.scenes.map((scene) => (
                    <div
                      key={scene.sceneNumber}
                      className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold text-[#0F172A] dark:text-white">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: scene.accentHex }}
                          />
                          <span>
                            Escena {scene.sceneNumber}: {scene.title}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-[#64748B]">
                          {scene.caption}
                        </span>
                      </div>
                      <p className="mt-1 text-[#475569] dark:text-slate-300 leading-relaxed">
                        {scene.narration}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
