import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Film,
  Gift,
  Loader2,
  Plug,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus } from '../lib/useOnlineStatus';

interface BillingPlanInfo {
  id: 'video_7' | 'roblox_5' | 'wheel_3';
  name: string;
  priceUsd: number;
  interval: 'month' | 'one_time';
  description: string;
  customPriceConfigured: boolean;
}

interface BillingOverviewResponse {
  stripeConfigured: boolean;
  webhookConfigured: boolean;
  plans: BillingPlanInfo[];
}

interface SubscriptionsPanelProps {
  userEmail: string;
  onOpenVideos: () => void;
  onOpenRoblox: () => void;
  onOpenWheel: () => void;
}

function PlanIcon({ id }: { id: BillingPlanInfo['id'] }) {
  if (id === 'video_7') return <Film className="h-5 w-5 text-indigo-400" aria-hidden="true" />;
  if (id === 'roblox_5') return <Plug className="h-5 w-5 text-sky-400" aria-hidden="true" />;
  return <Gift className="h-5 w-5 text-amber-400" aria-hidden="true" />;
}

export const SubscriptionsPanel: React.FC<SubscriptionsPanelProps> = ({
  userEmail,
  onOpenVideos,
  onOpenRoblox,
  onOpenWheel,
}) => {
  const isOnline = useOnlineStatus();
  const [overview, setOverview] = useState<BillingOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState<BillingPlanInfo['id'] | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch('/api/billing/overview');
        const data = (await res.json()) as BillingOverviewResponse;
        if (!cancelled && res.ok) setOverview(data);
      } catch {
        // Ignore transient failure
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  if (!isOnline) {
    return (
      <section className="mt-8 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-400/10 text-amber-500 dark:text-amber-300">
            <WifiOff className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-slate-100">
              Suscripciones y pagos (con internet)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
              Los planes de Videos IA, Roblox Studio Pro, créditos y la Ruleta de Navidad requieren conexión a internet. Tu aprendizaje de programación sigue activo sin conexión.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const handleCheckout = async (planId: BillingPlanInfo['id']) => {
    setMessage(null);
    setBusyPlan(planId);
    const endpoint =
      planId === 'video_7'
        ? '/api/video/create-checkout-session'
        : planId === 'roblox_5'
          ? '/api/billing/create-checkout-session'
          : '/api/wheel/create-checkout-session';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({
          kind: 'err',
          text: data?.error || 'No se pudo iniciar el pago en Stripe.',
        });
        return;
      }
      if (typeof data.checkoutUrl === 'string' && data.checkoutUrl.startsWith('https://')) {
        window.location.assign(data.checkoutUrl);
      } else {
        setMessage({ kind: 'err', text: 'No se recibió un enlace válido de Stripe.' });
      }
    } catch {
      setMessage({ kind: 'err', text: 'No se pudo conectar con Stripe en este momento.' });
    } finally {
      setBusyPlan(null);
    }
  };

  const openSection = (planId: BillingPlanInfo['id']) => {
    if (planId === 'video_7') onOpenVideos();
    else if (planId === 'roblox_5') onOpenRoblox();
    else onOpenWheel();
  };

  return (
    <section className="mt-8 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-[#E2E8F0] dark:border-slate-800 pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-[#0284C7] dark:text-sky-400" aria-hidden="true" />
            Suscripciones y pagos con Stripe
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
            Todos los planes y pagos únicos se procesan de forma segura mediante Stripe Checkout.
          </p>
        </div>

        {overview && (
          <span
            className={`inline-flex items-center gap-1.5 self-start rounded-md border px-2.5 py-1 text-[11px] font-semibold sm:self-auto ${
              overview.stripeConfigured
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {overview.stripeConfigured ? 'Stripe activo' : 'Pendiente STRIPE_SECRET_KEY'}
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8 text-xs text-[#64748B] dark:text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          Cargando planes de Stripe…
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {(overview?.plans || []).map((plan) => {
            const isBusy = busyPlan === plan.id;
            return (
              <article
                key={plan.id}
                className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
                      <PlanIcon id={plan.id} />
                    </span>
                    <div className="text-right">
                      <p className="font-display text-xl font-bold tabular-nums text-[#0F172A] dark:text-white">
                        ${plan.priceUsd}
                      </p>
                      <p className="text-[10px] font-medium text-[#64748B] dark:text-slate-400">
                        {plan.interval === 'month' ? 'USD / mes' : 'USD pago único'}
                      </p>
                    </div>
                  </div>

                  <h3 className="mt-3 font-display text-sm font-bold text-[#0F172A] dark:text-white">
                    {plan.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                    {plan.description}
                  </p>
                  <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {plan.customPriceConfigured ? 'Precio de Stripe vinculado' : 'Checkout automático Stripe'}
                  </p>
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleCheckout(plan.id)}
                    className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0284C7] px-3 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-60 transition-colors"
                  >
                    {isBusy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        Abriendo Stripe…
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                        {plan.interval === 'month'
                          ? `Suscribirse · $${plan.priceUsd}/mes`
                          : `Comprar giro · $${plan.priceUsd}`}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openSection(plan.id)}
                    className="inline-flex min-h-[34px] w-full items-center justify-center gap-1 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-[#334155] dark:text-slate-200 cursor-pointer hover:border-[#0284C7]"
                  >
                    Abrir sección
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {overview && !overview.stripeConfigured && (
        <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
          Para activar cobros reales en los 3 planes solo necesitas agregar{' '}
          <span className="font-mono font-semibold">STRIPE_SECRET_KEY</span> en{' '}
          <strong>Settings → Secrets</strong>. Los precios (<span className="font-mono">$7/mes</span>,{' '}
          <span className="font-mono">$5/mes</span> y <span className="font-mono">$3</span>) ya
          se crean automáticamente en Stripe; <span className="font-mono">STRIPE_PRICE_ID_*</span>{' '}
          y <span className="font-mono">STRIPE_WEBHOOK_SECRET</span> son opcionales.
        </p>
      )}

      {message && (
        <p
          className={`mt-4 rounded-lg border px-3.5 py-2.5 text-xs ${
            message.kind === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {message.text}
        </p>
      )}
    </section>
  );
};
