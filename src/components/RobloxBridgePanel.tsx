import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Cpu,
  CreditCard,
  Download,
  Loader2,
  Mic,
  MicOff,
  PanelRightClose,
  PanelRightOpen,
  Plug,
  Plus,
  Send,
  Sparkles,
  Terminal,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  BillingStatus,
  Model3DBlueprint,
  RobloxCommandItem,
  RobloxCreditPack,
  RobloxPerformanceMode,
  RobloxQuotaStatus,
} from '../types';
import {
  blueprintToLuauScript,
  buildRobloxPluginLua,
} from '../lib/robloxPlugin';

interface RobloxBridgePanelProps {
  userEmail: string;
  active3DModel: Model3DBlueprint;
  trialEntitlementToken?: string | null;
}

const ROBLOX_CLIENT_ID_KEY = 'api_studios_roblox_cid_v1';

function getOrCreateRobloxClientId(): string {
  try {
    const existing = window.localStorage.getItem(ROBLOX_CLIENT_ID_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{8,64}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `rbxcid-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(ROBLOX_CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return `rbxcid-mem-${Date.now()}`;
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface WorkspaceMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: RobloxPerformanceMode;
  command?: RobloxCommandItem;
  timestamp: string;
}

const PERFORMANCE_MODES: Array<{
  id: RobloxPerformanceMode;
  label: string;
  shortDesc: string;
  cost: number;
  icon: 'zap' | 'cpu' | 'sparkles';
  activeClass: string;
}> = [
  {
    id: 'fast',
    label: 'Rápido',
    shortDesc: 'Respuestas al instante · 1 cr.',
    cost: 1,
    icon: 'zap',
    activeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
  },
  {
    id: 'balanced',
    label: 'Equilibrado',
    shortDesc: 'Calidad y velocidad · 1 cr.',
    cost: 1,
    icon: 'cpu',
    activeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/50',
  },
  {
    id: 'pro',
    label: 'Pro',
    shortDesc: 'Arquitectura avanzada · 2 cr.',
    cost: 2,
    icon: 'sparkles',
    activeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
  },
];

const QUICK_STARTERS: Array<{ title: string; subtitle: string; prompt: string }> = [
  {
    title: 'Obby neón flotante',
    subtitle: '8 plataformas con checkpoints',
    prompt: 'Crea un mini recorrido obby flotante de 8 plataformas neón azul y morado con checkpoint inicial y final.',
  },
  {
    title: 'Tienda moderna',
    subtitle: 'Mostrador, cristal y luz cálida',
    prompt: 'Construye una tienda moderna con mostrador, techo de cristal, puerta abierta, letrero y luz cálida interior.',
  },
  {
    title: 'Espada con script',
    subtitle: 'Tool lista en StarterPack',
    prompt: 'Crea una Tool de espada brillante en StarterPack con un Script básico de daño al golpear.',
  },
  {
    title: 'Atardecer cinematográfico',
    subtitle: 'Lighting + atmósfera + bloom',
    prompt: 'Configura Lighting con un atardecer cinematográfico naranja y violeta, atmósfera suave y bloom sutil.',
  },
];

function ModeIcon({ icon, className }: { icon: 'zap' | 'cpu' | 'sparkles'; className?: string }) {
  if (icon === 'zap') return <Zap className={className} aria-hidden="true" />;
  if (icon === 'sparkles') return <Sparkles className={className} aria-hidden="true" />;
  return <Cpu className={className} aria-hidden="true" />;
}

function getModeMeta(mode?: RobloxPerformanceMode) {
  return PERFORMANCE_MODES.find((m) => m.id === mode) || PERFORMANCE_MODES[1];
}

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function downloadTextFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function timeLabel(): string {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export const RobloxBridgePanel: React.FC<RobloxBridgePanelProps> = ({
  userEmail,
  active3DModel,
  trialEntitlementToken = null,
}) => {
  const clientId = useMemo(() => getOrCreateRobloxClientId(), []);

  // Billing / Subscription (token strictly in memory)
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [quota, setQuota] = useState<RobloxQuotaStatus | null>(null);
  const [entitlementToken, setEntitlementToken] = useState<string | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [billingMessage, setBillingMessage] = useState<string | null>(null);

  // Free live plugin bridge state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pairingToken, setPairingToken] = useState<string | null>(null);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [serverOrigin, setServerOrigin] = useState('');
  const [connected, setConnected] = useState(false);
  const [lastHeartbeat, setLastHeartbeat] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [history, setHistory] = useState<RobloxCommandItem[]>([]);

  // Workspace UI state (lemonade.gg style)
  const [showInspector, setShowInspector] = useState(true);
  const [performanceMode, setPerformanceMode] = useState<RobloxPerformanceMode>('balanced');
  const [prompt, setPrompt] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [queueingId, setQueueingId] = useState<string | null>(null);
  const [messages, setMessages] = useState<WorkspaceMessage[]>([]);
  const [expandedCodeIds, setExpandedCodeIds] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showCreditsModal, setShowCreditsModal] = useState(false);
  const [buyingPackId, setBuyingPackId] = useState<RobloxCreditPack['id'] | null>(null);
  const [creditsError, setCreditsError] = useState<string | null>(null);

  const threadRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const effectiveToken = entitlementToken || trialEntitlementToken || null;
  const usingWheelTrial = Boolean(!entitlementToken && trialEntitlementToken);

  const authHeaders = (extra?: Record<string, string>): Record<string, string> => {
    const headers: Record<string, string> = {
      'x-roblox-client-id': clientId,
      ...(extra || {}),
    };
    if (effectiveToken) {
      headers.Authorization = `Bearer ${effectiveToken}`;
    }
    return headers;
  };

  const flashCopied = (key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3600);
  };

  useEffect(() => {
    threadRef.current?.scrollTo({
      top: threadRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, generating]);

  // Load billing + daily free quota + handle Stripe return
  useEffect(() => {
    let cancelled = false;

    const loadAll = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const billingParam = params.get('billing');
        const returnSessionId = params.get('session_id');

        if (billingParam === 'canceled') {
          setBillingMessage('Pago cancelado. No se realizó ningún cargo.');
          window.history.replaceState({}, '', window.location.pathname);
        }

        if (billingParam === 'rbxcredits_canceled') {
          setBillingMessage('Compra de créditos cancelada. No se realizó ningún cargo.');
          window.history.replaceState({}, '', window.location.pathname);
        }

        if (billingParam === 'rbxcredits_success' && returnSessionId) {
          const verifyRes = await fetch('/api/roblox/credits/verify-session', {
            method: 'POST',
            headers: authHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ sessionId: returnSessionId }),
          });
          const verifyData = await verifyRes.json();
          if (!cancelled) {
            if (verifyRes.ok && verifyData.quota) {
              setQuota(verifyData.quota as RobloxQuotaStatus);
              if (verifyData.credited) {
                showNotice(
                  `¡Pago confirmado! Se añadieron +${verifyData.creditsAdded} créditos a tu cuenta.`,
                );
              } else if (verifyData.alreadyRedeemed) {
                setBillingMessage('Este pack de créditos ya fue acreditado anteriormente.');
              }
            } else {
              setBillingMessage(
                verifyData?.error || 'No se pudo confirmar tu compra de créditos.',
              );
            }
          }
          window.history.replaceState({}, '', window.location.pathname);
        }

        if (billingParam === 'success' && returnSessionId) {
          const verifyRes = await fetch('/api/billing/verify-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: returnSessionId }),
          });
          const verifyData = await verifyRes.json();
          if (!cancelled) {
            if (verifyRes.ok && verifyData.entitlementToken) {
              setEntitlementToken(verifyData.entitlementToken);
              setBillingMessage('Plan Pro ($5 USD/mes) activo: créditos ilimitados en Roblox Studio.');
            } else {
              setBillingMessage(
                verifyData?.error || 'No se pudo confirmar el pago en este momento.',
              );
            }
          }
          window.history.replaceState({}, '', window.location.pathname);
        }

        const [billingRes, quotaRes] = await Promise.all([
          fetch('/api/billing/status', { headers: authHeaders() }),
          fetch('/api/roblox/quota', { headers: authHeaders() }),
        ]);

        if (!cancelled) {
          if (billingRes.ok) {
            setBilling((await billingRes.json()) as BillingStatus);
          }
          if (quotaRes.ok) {
            setQuota((await quotaRes.json()) as RobloxQuotaStatus);
          }
        }
      } catch {
        // Leave existing state on transient error
      }
    };

    void loadAll();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveToken, clientId]);

  // Poll live plugin heartbeat & execution history
  useEffect(() => {
    if (!sessionId || !ownerToken) return;
    let cancelled = false;

    const pollStatus = async () => {
      try {
        const res = await fetch(
          `/api/roblox/session/${encodeURIComponent(sessionId)}/status`,
          { headers: { 'x-owner-token': ownerToken } },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          connected?: boolean;
          lastHeartbeatAt?: string | null;
          history?: RobloxCommandItem[];
        };
        if (cancelled) return;
        setConnected(Boolean(data.connected));
        setLastHeartbeat(data.lastHeartbeatAt || null);
        if (Array.isArray(data.history)) setHistory(data.history);
      } catch {
        // Transient network hiccup
      }
    };

    void pollStatus();
    const timer = window.setInterval(() => void pollStatus(), 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sessionId, ownerToken]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
    };
  }, []);

  const pluginSource =
    sessionId && pairingToken
      ? buildRobloxPluginLua({
          serverOrigin: serverOrigin || window.location.origin,
          sessionId,
          pairingToken,
        })
      : '';

  const handleSubscribe = async () => {
    setErrorMsg(null);
    setBillingMessage(null);
    setCheckoutLoading(true);
    try {
      const res = await fetch('/api/billing/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBillingMessage(data?.error || 'No se pudo iniciar el pago de $5 USD/mes.');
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

  const handleCreateBridgeSession = async () => {
    setErrorMsg(null);
    setSessionLoading(true);
    try {
      const res = await fetch('/api/roblox/session', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'No se pudo crear la sesión con Roblox Studio.');
        return;
      }
      setSessionId(data.sessionId);
      setPairingToken(data.pairingToken);
      setOwnerToken(data.ownerToken);
      setServerOrigin(data.serverOrigin || window.location.origin);
      setConnected(false);
      setLastHeartbeat(null);
      setShowInspector(true);
      showNotice('Plugin listo. Descárgalo e instálalo en Roblox Studio.');
    } catch {
      setErrorMsg('No se pudo conectar con el servidor para crear el puente.');
    } finally {
      setSessionLoading(false);
    }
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
      setErrorMsg('Tu navegador no admite voz. Escribe tu orden.');
      return;
    }

    try {
      const rec = new SpeechCtor();
      rec.lang = 'es-ES';
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const text = ev.results[0]?.[0]?.transcript?.trim();
        if (text) setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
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

  const handleGenerate = async (customPrompt?: string) => {
    const text = (customPrompt !== undefined ? customPrompt : prompt).trim();
    if (!text) {
      setErrorMsg('Escribe o dicta qué quieres construir en Roblox Studio.');
      return;
    }
    if (generating) return;

    setErrorMsg(null);
    const chosenMode = performanceMode;
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        mode: chosenMode,
        timestamp: timeLabel(),
      },
    ]);
    if (customPrompt === undefined) setPrompt('');
    setGenerating(true);

    try {
      const res = await fetch('/api/roblox/command', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ prompt: text, performanceMode: chosenMode }),
      });
      const data = await res.json();
      if (data?.quota) setQuota(data.quota as RobloxQuotaStatus);
      if (!res.ok) {
        if (res.status === 402 || data?.code === 'INSUFFICIENT_CREDITS') {
          setCreditsError(null);
          setShowCreditsModal(true);
        }
        throw new Error(data?.error || 'No se pudo generar el script Luau.');
      }

      const cmd = data as RobloxCommandItem;
      setExpandedCodeIds((prev) => ({ ...prev, [cmd.id]: true }));
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${cmd.id}`,
          role: 'assistant',
          text: cmd.summary,
          mode: cmd.performanceMode || chosenMode,
          command: cmd,
          timestamp: timeLabel(),
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al generar orden.';
      setErrorMsg(msg);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: msg,
          mode: chosenMode,
          timestamp: timeLabel(),
        },
      ]);
    } finally {
      setGenerating(false);
    }
  };

  const handleBring3DModel = () => {
    setErrorMsg(null);
    const luauCode = blueprintToLuauScript(active3DModel, 3);
    const cmd: RobloxCommandItem = {
      id: `rbx-model-${Date.now()}`,
      prompt: `Traer modelo 3D: ${active3DModel.title}`,
      title: `Modelo 3D: ${active3DModel.title}`,
      summary: `Script Luau directo con las ${active3DModel.parts.length} piezas del visor 3D (gratis, 0 créditos).`,
      category: 'Modelo 3D',
      performanceMode: 'fast',
      luauCode,
      status: 'draft',
      createdAt: new Date().toISOString(),
    };
    setExpandedCodeIds((prev) => ({ ...prev, [cmd.id]: true }));
    setMessages((prev) => [
      ...prev,
      {
        id: `m-${cmd.id}`,
        role: 'assistant',
        text: cmd.summary,
        mode: 'fast',
        command: cmd,
        timestamp: timeLabel(),
      },
    ]);
    showNotice(`Modelo "${active3DModel.title}" listo para enviar.`);
  };

  const handleSendToStudio = async (cmd: RobloxCommandItem) => {
    setErrorMsg(null);
    if (!sessionId || !ownerToken) {
      setShowInspector(true);
      setErrorMsg('Conecta primero tu plugin gratis en el panel derecho.');
      return;
    }

    setQueueingId(cmd.id);
    try {
      const res = await fetch('/api/roblox/queue', {
        method: 'POST',
        headers: authHeaders({
          'Content-Type': 'application/json',
          'x-owner-token': ownerToken,
        }),
        body: JSON.stringify({
          sessionId,
          id: cmd.id,
          prompt: cmd.prompt,
          title: cmd.title,
          summary: cmd.summary,
          luauCode: cmd.luauCode,
          category: cmd.category,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'No se pudo enviar la orden a Roblox Studio.');
      }
      if (data.command) {
        setHistory((prev) =>
          [data.command, ...prev.filter((h) => h.id !== data.command.id)].slice(0, 20),
        );
      }
      showNotice(
        connected
          ? 'Enviado a Roblox Studio. Revisa tu escena en unos segundos.'
          : 'Orden en cola. Se ejecutará al pulsar Conectar puente en Studio.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al enviar a Studio.');
    } finally {
      setQueueingId(null);
    }
  };

  const handleBuyCreditPack = async (packId: RobloxCreditPack['id']) => {
    setCreditsError(null);
    setBuyingPackId(packId);
    try {
      const res = await fetch('/api/roblox/credits/create-checkout-session', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ packId, email: userEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreditsError(data?.error || 'No se pudo iniciar la compra de créditos en Stripe.');
        return;
      }
      if (typeof data.checkoutUrl === 'string' && data.checkoutUrl.startsWith('https://')) {
        window.location.assign(data.checkoutUrl);
      } else {
        setCreditsError('No se recibió un enlace válido de Stripe.');
      }
    } catch {
      setCreditsError('No se pudo conectar con Stripe en este momento.');
    } finally {
      setBuyingPackId(null);
    }
  };

  const activeModeMeta = getModeMeta(performanceMode);
  const totalAvailableCredits = quota
    ? quota.totalAvailable ?? quota.remainingToday
    : 5;
  const canAffordCurrentMode =
    !quota || quota.unlimited || totalAvailableCredits >= activeModeMeta.cost;
  const creditPacks: RobloxCreditPack[] = quota?.creditPacks || [
    { id: 'credits_20', credits: 20, priceUsd: 3, label: '20 créditos' },
    { id: 'credits_50', credits: 50, priceUsd: 6, label: '50 créditos', badge: 'Más popular' },
    { id: 'credits_120', credits: 120, priceUsd: 12, label: '120 créditos', badge: 'Mejor precio' },
  ];
  const resetTimeLabel = quota?.nextResetIso
    ? new Date(quota.nextResetIso).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '00:00';

  return (
    <div className="flex flex-col gap-3">
      {/* lemonade.gg-style Top IDE Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-[#0B1424] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 font-display font-bold text-white">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full ${
                connected
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
                  : sessionId
                    ? 'bg-amber-400'
                    : 'bg-slate-500'
              }`}
            />
            <span>Roblox Studio</span>
          </div>
          <span className="hidden sm:inline text-slate-600">·</span>
          <span className="text-[11px] text-slate-300">
            {connected
              ? 'Plugin conectado'
              : sessionId
                ? 'Esperando plugin'
                : 'Conexión gratis'}
          </span>

          {/* Daily free + paid credits badge */}
          <button
            type="button"
            onClick={() => {
              if (!quota?.unlimited) {
                setCreditsError(null);
                setShowCreditsModal(true);
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums transition-colors ${
              quota?.unlimited
                ? 'border-amber-400/45 bg-amber-400/10 text-amber-300 cursor-default'
                : totalAvailableCredits === 0
                  ? 'border-rose-500/45 bg-rose-500/15 text-rose-300 cursor-pointer hover:bg-rose-500/25'
                  : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 cursor-pointer hover:border-emerald-400'
            }`}
          >
            {quota?.unlimited ? (
              <>
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {usingWheelTrial ? 'Prueba 1h · Ilimitado' : 'Pro · Ilimitado'}
              </>
            ) : totalAvailableCredits === 0 ? (
              <>
                <Plus className="h-3 w-3" aria-hidden="true" />
                0 créditos · Recargar
              </>
            ) : quota && quota.paidCredits > 0 ? (
              <>
                <Zap className="h-3 w-3" aria-hidden="true" />
                {quota.remainingToday} gratis + {quota.paidCredits} extra
              </>
            ) : (
              <>
                <Zap className="h-3 w-3" aria-hidden="true" />
                {quota ? `${quota.remainingToday}/${quota.dailyFreeLimit}` : '5/5'} gratis hoy
              </>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {!quota?.unlimited && (
            <>
              <button
                type="button"
                onClick={() => {
                  setCreditsError(null);
                  setShowCreditsModal(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 cursor-pointer hover:bg-emerald-500/20 transition-colors"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Créditos
              </button>
              <button
                type="button"
                disabled={checkoutLoading}
                onClick={handleSubscribe}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 cursor-pointer hover:bg-amber-400 disabled:opacity-60 transition-colors"
              >
                {checkoutLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-3 w-3" aria-hidden="true" />
                )}
                Pro · $5/mes
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 cursor-pointer hover:border-sky-400 transition-colors"
          >
            {showInspector ? (
              <>
                <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Ocultar plugin</span>
              </>
            ) : (
              <>
                <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Conectar plugin</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Split: Spacious lemonade.gg Chat Canvas + Collapsible Plugin Inspector */}
      <div
        className={`grid grid-cols-1 gap-4 items-stretch ${
          showInspector ? 'lg:grid-cols-[1fr_340px]' : ''
        }`}
      >
        {/* Left/Main Workspace: Thread + Floating Composer */}
        <section className="flex flex-col rounded-2xl border border-slate-800 bg-[#070E1B] overflow-hidden min-h-[600px] lg:h-[670px]">
          {/* Scrollable Message Thread */}
          <div ref={threadRef} className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 space-y-4">
            {messages.length === 0 ? (
              <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center py-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
                  <Terminal className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  ¿Qué construimos hoy en Roblox Studio?
                </h2>
                <p className="mt-2 max-w-lg text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Conecta tu plugin gratis, elige tu nivel de rendimiento (
                  <strong className="text-slate-200">Rápido</strong>,{' '}
                  <strong className="text-slate-200">Equilibrado</strong> o{' '}
                  <strong className="text-slate-200">Pro</strong>) y genera scripts Luau seguros al
                  instante.
                </p>

                <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 text-left">
                  {QUICK_STARTERS.map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => void handleGenerate(item.prompt)}
                      disabled={generating || !canAffordCurrentMode}
                      className="group rounded-xl border border-slate-800 bg-[#0C1628] p-3.5 cursor-pointer hover:border-sky-500/60 hover:bg-[#101E36] disabled:opacity-50 transition-all"
                    >
                      <p className="text-xs font-semibold text-white group-hover:text-sky-300 transition-colors">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{item.subtitle}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const modeMeta = getModeMeta(msg.mode);
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#0284C7] px-4 py-2.5 text-sm text-white">
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                        <p className="mt-1 text-[10px] text-sky-100/80 tabular-nums">
                          {modeMeta.label} · {msg.timestamp}
                        </p>
                      </div>
                    </div>
                  );
                }

                const cmd = msg.command;
                const isCodeOpen = cmd ? expandedCodeIds[cmd.id] !== false : false;
                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full max-w-[96%] rounded-2xl rounded-tl-sm border border-slate-800 bg-[#0C1628] p-4 text-slate-100">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${modeMeta.activeClass}`}
                          >
                            <ModeIcon icon={modeMeta.icon} className="h-3 w-3" />
                            {modeMeta.label}
                          </span>
                          {cmd && (
                            <span className="truncate font-display text-sm font-bold text-white">
                              {cmd.title}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 tabular-nums">
                          {msg.timestamp}
                        </span>
                      </div>

                      <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-300">
                        {msg.text}
                      </p>

                      {cmd && (
                        <div className="mt-3 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={queueingId === cmd.id}
                              onClick={() => void handleSendToStudio(cmd)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-55 transition-colors"
                            >
                              {queueingId === cmd.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              Enviar a Studio
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(cmd.luauCode);
                                  flashCopied(`code-${cmd.id}`);
                                } catch {
                                  setErrorMsg('No se pudo copiar el código Luau.');
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer hover:border-sky-400"
                            >
                              {copiedKey === `code-${cmd.id}` ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              Copiar Luau
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCodeIds((prev) => ({
                                  ...prev,
                                  [cmd.id]: !isCodeOpen,
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-400 cursor-pointer hover:text-white"
                            >
                              {isCodeOpen ? (
                                <>
                                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                                  Ocultar código
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                  Ver código
                                </>
                              )}
                            </button>
                          </div>

                          {isCodeOpen && (
                            <pre className="max-h-72 overflow-auto rounded-xl border border-slate-800 bg-[#050A14] p-3 text-xs leading-relaxed text-sky-100 font-mono">
                              <code>{cmd.luauCode}</code>
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {generating && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0C1628] px-4 py-3 text-xs text-slate-300">
                  <Loader2 className="h-4 w-4 animate-spin text-sky-400" aria-hidden="true" />
                  Construyendo script en modo {activeModeMeta.label}…
                </div>
              </div>
            )}
          </div>

          {/* Alerts / Notices */}
          {(errorMsg || toast || (quota && !quota.unlimited && !canAffordCurrentMode)) && (
            <div className="px-4 pb-2 space-y-1.5">
              {toast && (
                <p className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
                  {toast}
                </p>
              )}
              {errorMsg && (
                <p className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
                  {errorMsg}
                </p>
              )}
              {quota && !quota.unlimited && !canAffordCurrentMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {totalAvailableCredits === 0
                      ? `Te quedaste sin créditos. Recarga ahora o espera a las ${resetTimeLabel} UTC.`
                      : `El modo ${activeModeMeta.label} requiere ${activeModeMeta.cost} créditos (tienes ${totalAvailableCredits}).`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCreditsError(null);
                        setShowCreditsModal(true);
                      }}
                      className="rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 cursor-pointer hover:bg-emerald-400"
                    >
                      Comprar créditos
                    </button>
                    <button
                      type="button"
                      onClick={handleSubscribe}
                      className="rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 cursor-pointer hover:bg-amber-400"
                    >
                      Pro · $5/mes
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Floating lemonade.gg-style Composer */}
          <div className="p-3 sm:p-4 border-t border-slate-800/80 bg-[#070E1B]">
            <div className="rounded-2xl border border-slate-700/90 bg-[#0D1729] p-3 focus-within:border-sky-400 transition-colors">
              <textarea
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleGenerate();
                  }
                }}
                placeholder="Describe qué quieres construir, iluminar o programar en Roblox Studio…"
                className="w-full resize-none bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
                {/* Performance Tier Selector */}
                <div
                  role="radiogroup"
                  aria-label="Rendimiento de la IA"
                  className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#070E1B] p-1 border border-slate-800"
                >
                  {PERFORMANCE_MODES.map((mode) => {
                    const active = performanceMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        title={mode.shortDesc}
                        onClick={() => setPerformanceMode(mode.id)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                          active
                            ? mode.activeClass
                            : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <ModeIcon icon={mode.icon} className="h-3 w-3" />
                        <span>{mode.label}</span>
                        {!quota?.unlimited && (
                          <span className="text-[10px] opacity-75">{mode.cost}cr</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Actions: Bring 3D, Voice Mic, Send */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleBring3DModel}
                    title={`Traer modelo 3D: ${active3DModel.title}`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-semibold text-slate-300 cursor-pointer hover:border-sky-400 hover:text-white transition-colors"
                  >
                    <Box className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span className="hidden sm:inline">3D</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    aria-pressed={isListening}
                    aria-label={isListening ? 'Detener micrófono' : 'Dictar orden'}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer transition-colors ${
                      isListening
                        ? 'border-rose-500 bg-rose-600 text-white'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-sky-400 hover:text-white'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={generating || !prompt.trim() || !canAffordCurrentMode}
                    onClick={() => void handleGenerate()}
                    aria-label="Generar orden"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0284C7] text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
            <p className="mt-1.5 flex items-center justify-between px-1 text-[10px] text-slate-500">
              <span>{activeModeMeta.shortDesc} · Ctrl+Z deshace cambios en Studio</span>
              <span>Enter enviar</span>
            </p>
          </div>
        </section>

        {/* Collapsible Right Inspector: Free Plugin Bridge + History + $5 Pro Stripe */}
        {showInspector && (
          <aside className="flex flex-col gap-3.5">
            {/* Free Plugin Connector */}
            <section className="rounded-2xl border border-slate-800 bg-[#0B1424] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                  <Plug className="h-4 w-4 text-sky-400" aria-hidden="true" />
                  Conectar plugin (Gratis)
                </h3>
                {sessionId && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      connected
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {connected ? 'En línea' : 'Esperando'}
                  </span>
                )}
              </div>

              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                Gratis para cualquier proyecto. Empareja Studio una vez y envía tus scripts con 1 clic.
              </p>

              <button
                type="button"
                disabled={sessionLoading}
                onClick={() => void handleCreateBridgeSession()}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0284C7] px-3 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-55 transition-colors"
              >
                {sessionLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Plug className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {sessionId ? 'Regenerar código' : 'Generar código gratis'}
              </button>

              {sessionId && (
                <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Sesión</span>
                    <span className="font-mono font-semibold text-sky-300">{sessionId}</span>
                  </div>
                  {lastHeartbeat && (
                    <p className="text-[10px] text-slate-400">
                      Último pulso: {new Date(lastHeartbeat).toLocaleTimeString('es-ES')}
                    </p>
                  )}
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(pluginSource, 'APIStudiosBridge.server.lua')
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer hover:bg-slate-700"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      Plugin .lua
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(pluginSource);
                          flashCopied('plugin');
                        } catch {
                          setErrorMsg('No se pudo copiar el plugin.');
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 cursor-pointer hover:border-sky-400"
                    >
                      {copiedKey === 'plugin' ? (
                        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      Copiar
                    </button>
                  </div>
                  <ol className="list-decimal pl-4 space-y-0.5 text-[10px] text-slate-400">
                    <li>Guárdalo en <span className="font-mono">Roblox/Plugins</span>.</li>
                    <li>Activa <strong>Allow HTTP Requests</strong> en Game Settings.</li>
                    <li>Pulsa <strong>Puente IA → Conectar</strong> en Studio.</li>
                  </ol>
                </div>
              )}
            </section>

            {/* Execution History */}
            <section className="rounded-2xl border border-slate-800 bg-[#0B1424] p-4">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                Cola y registro ({history.length})
              </h3>
              {history.length === 0 ? (
                <p className="mt-2 text-[11px] text-slate-500">
                  Las órdenes que envíes a Roblox Studio aparecerán aquí.
                </p>
              ) : (
                <div className="mt-2.5 space-y-1.5 max-h-48 overflow-y-auto">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#070E1B] px-2.5 py-2 text-[11px]"
                    >
                      <span className="truncate font-medium text-slate-200">{item.title}</span>
                      <span
                        className={`inline-flex items-center gap-1 shrink-0 font-semibold ${
                          item.status === 'completed'
                            ? 'text-emerald-400'
                            : item.status === 'failed'
                              ? 'text-rose-400'
                              : 'text-sky-400'
                        }`}
                      >
                        {item.status === 'completed' && (
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        )}
                        {item.status === 'failed' && (
                          <XCircle className="h-3 w-3" aria-hidden="true" />
                        )}
                        {item.status === 'completed'
                          ? 'OK'
                          : item.status === 'failed'
                            ? 'Error'
                            : 'Cola'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Plan Pro $5/mo Stripe Card */}
            <section className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-500/10 to-[#0B1424] p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-white">Plan Pro</h3>
                <span className="font-display text-lg font-bold text-amber-300 tabular-nums">
                  $5<span className="text-[10px] font-sans text-slate-400">/mes</span>
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                Quita el límite de 5 créditos diarios y usa <strong>Rápido</strong>,{' '}
                <strong>Equilibrado</strong> y <strong>Pro</strong> de forma ilimitada con Stripe.
              </p>

              <div className="mt-3 space-y-2">
                {billing?.active ? (
                  <>
                    <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300">
                      {usingWheelTrial
                        ? 'Prueba gratis de 1 hora activa (Ruleta)'
                        : `Pro activo · ${billing.customerEmail || 'Stripe'}`}
                    </p>
                    {entitlementToken && (
                      <button
                        type="button"
                        disabled={checkoutLoading}
                        onClick={() => void handleManagePortal()}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-200 cursor-pointer hover:border-sky-400"
                      >
                        <CreditCard className="h-3 w-3" aria-hidden="true" />
                        Gestionar en Stripe
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setCreditsError(null);
                        setShowCreditsModal(true);
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 cursor-pointer hover:bg-emerald-500/25 transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Comprar créditos (desde $3)
                    </button>
                    <button
                      type="button"
                      disabled={checkoutLoading}
                      onClick={handleSubscribe}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 cursor-pointer hover:bg-amber-400 disabled:opacity-60 transition-colors"
                    >
                      {checkoutLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Activar ilimitado · $5/mes
                    </button>
                  </>
                )}
              </div>

              {billing && !billing.stripeConfigured && (
                <p className="mt-2 text-[10px] leading-relaxed text-amber-300/90">
                  Agrega <span className="font-mono">STRIPE_SECRET_KEY</span> en{' '}
                  <strong>Settings → Secrets</strong> para cobrar créditos y Pro vía Stripe.
                </p>
              )}
              {billingMessage && (
                <p className="mt-2 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-200">
                  {billingMessage}
                </p>
              )}
            </section>
          </aside>
        )}
      </div>

      {/* Buy Credits Modal (Stripe One-Time Packs + Pro $5/mo) */}
      {showCreditsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="roblox-credits-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          onClick={() => setShowCreditsModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0B1424] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="roblox-credits-title"
                  className="font-display text-xl font-bold text-white"
                >
                  Recargar créditos de Roblox Studio
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Los créditos comprados <strong className="text-slate-200">no expiran</strong>. Se
                  usan automáticamente cuando terminas tus 5 gratis diarios.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreditsModal(false)}
                aria-label="Cerrar ventana"
                className="rounded-lg p-1.5 text-slate-400 cursor-pointer hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {creditPacks.map((pack) => {
                const isBusy = buyingPackId === pack.id;
                const isPopular = pack.id === 'credits_50';
                return (
                  <div
                    key={pack.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 ${
                      isPopular
                        ? 'border-emerald-400/70 bg-emerald-500/10'
                        : 'border-slate-800 bg-[#070E1B]'
                    }`}
                  >
                    <div>
                      <p className="h-4 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        {pack.badge || ''}
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-white tabular-nums">
                        {pack.credits}
                      </p>
                      <p className="text-[11px] text-slate-400">créditos IA</p>
                      <p className="mt-2 font-display text-xl font-bold text-amber-300 tabular-nums">
                        ${pack.priceUsd}{' '}
                        <span className="text-[10px] font-sans text-slate-400">USD</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy || buyingPackId !== null}
                      onClick={() => void handleBuyCreditPack(pack.id)}
                      className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg bg-[#0284C7] px-3 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-55 transition-colors"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        'Comprar'
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-bold text-amber-200">
                  ¿Prefieres no contar créditos? Plan Pro · $5 USD/mes
                </p>
                <p className="text-[11px] text-slate-300">
                  Uso ilimitado en Rápido, Equilibrado y Pro todos los días.
                </p>
              </div>
              <button
                type="button"
                disabled={checkoutLoading}
                onClick={handleSubscribe}
                className="shrink-0 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 cursor-pointer hover:bg-amber-400 disabled:opacity-60"
              >
                {checkoutLoading ? 'Abriendo…' : 'Ir a Pro'}
              </button>
            </div>

            {creditsError && (
              <p className="mt-3 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {creditsError}
              </p>
            )}

            {billing && !billing.stripeConfigured && (
              <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                Para cobrar estos packs con Stripe solo agrega{' '}
                <span className="font-mono font-semibold">STRIPE_SECRET_KEY</span> en{' '}
                <strong>Settings → Secrets</strong>.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
