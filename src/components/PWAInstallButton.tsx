import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Monitor,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../lib/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'header' | 'chrome';
}

type GuideTab = 'android' | 'ios' | 'desktop';

function GoogleChromeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#FFFFFF" />
      <path d="M12 2a10 10 0 0 1 8.66 5H12a5 5 0 0 0-4.33 2.5L4.34 4.86A9.97 9.97 0 0 1 12 2Z" fill="#EA4335" />
      <path d="M20.66 7A10 10 0 0 1 12 22l4.33-7.5A5 5 0 0 0 12 7h8.66Z" fill="#FBBC05" />
      <path d="M12 22A10 10 0 0 1 4.34 4.86L7.67 9.5a5 5 0 0 0 8.66 5L12 22Z" fill="#34A853" />
      <circle cx="12" cy="12" r="4" fill="#4285F4" stroke="#FFFFFF" strokeWidth="1.2" />
    </svg>
  );
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [guideTab, setGuideTab] = useState<GuideTab>(() => (isIOS ? 'ios' : 'android'));
  const [justInstalled, setJustInstalled] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setGuideTab(isIOS ? 'ios' : 'android');
  }, [isIOS]);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setJustInstalled(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      const url = window.location.origin + '/';
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (justInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-300 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        App descargada
      </span>
    );
  }

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          title="Descargar app desde Google Chrome"
          aria-label="Descargar app desde Google Chrome"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/25 bg-white px-2.5 sm:px-3 text-xs font-bold text-[#0F172A] cursor-pointer hover:bg-sky-50 hover:border-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.22)] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <GoogleChromeIcon className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">Descargar app</span>
        </button>
      ) : variant === 'chrome' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-sky-300/40 bg-white px-5 py-2.5 text-sm font-bold text-[#0F172A] cursor-pointer hover:bg-sky-50 shadow-[0_0_16px_rgba(56,189,248,0.22)] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <GoogleChromeIcon className="h-4 w-4 shrink-0" />
          <span>Descargar desde Google Chrome</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-[#0284C7] dark:text-sky-200 cursor-pointer hover:bg-sky-500/25 transition-colors whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Descargar app
        </button>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-app-modal-title"
          onClick={() => setShowGuide(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0F172A] p-6 text-slate-100 shadow-2xl animate-modal-enter"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt=""
                  className="h-11 w-11 rounded-xl border border-slate-700 object-cover shrink-0"
                />
                <div>
                  <h3 id="install-app-modal-title" className="font-display text-lg font-bold text-white">
                    Descargar desde Google
                  </h3>
                  <p className="text-xs text-slate-400">
                    Instala API STUDIOS directo desde Google Chrome
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar guía de instalación"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={() => void handleClick()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-white py-2.5 text-sm font-semibold text-[#0F172A] cursor-pointer hover:bg-slate-100 transition-colors"
              >
                <GoogleChromeIcon className="h-4 w-4 shrink-0" />
                Instalar ahora con Google Chrome
              </button>
            )}

            <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-slate-950 p-1">
              {(
                [
                  { id: 'android', label: 'Google Android', icon: Smartphone },
                  { id: 'desktop', label: 'Google PC', icon: Monitor },
                  { id: 'ios', label: 'iPhone', icon: Smartphone },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = guideTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGuideTab(id)}
                    className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0284C7] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm text-slate-200">
              {guideTab === 'android' && (
                <ol className="space-y-2 list-decimal list-inside">
                  <li>Copia el enlace y ábrelo en <strong>Google Chrome</strong>.</li>
                  <li>Toca el menú <strong>⋮</strong> (arriba a la derecha).</li>
                  <li>Pulsa <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.</li>
                </ol>
              )}
              {guideTab === 'desktop' && (
                <ol className="space-y-2 list-decimal list-inside">
                  <li>Abre el enlace en <strong>Google Chrome</strong> (o Edge).</li>
                  <li>Haz clic en el icono de <strong>Instalar</strong> dentro de la barra de direcciones.</li>
                  <li>Confirma y quedará lista en tu escritorio o menú de apps.</li>
                </ol>
              )}
              {guideTab === 'ios' && (
                <ol className="space-y-2 list-decimal list-inside">
                  <li>Abre el enlace en <strong>Safari</strong> o <strong>Chrome para iPhone</strong>.</li>
                  <li>Toca el botón <strong>Compartir</strong> (cuadrado con flecha).</li>
                  <li>Elige <strong>Añadir a pantalla de inicio</strong> y confirma.</li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-semibold text-slate-200 cursor-pointer hover:border-sky-400 hover:text-sky-300 transition-colors"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    Enlace copiado para Google Chrome
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copiar enlace para abrir en Google Chrome
                  </>
                )}
              </button>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200">
              <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
              <span>
                Descarga directa desde el navegador (no requiere Google Play Store). Una vez instalada, <strong>aprender a programar funciona sin internet</strong>.
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-lg bg-[#0284C7] py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] cursor-pointer transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
