import React from 'react';
import { WifiOff } from 'lucide-react';
import { usePWAInstall } from '../lib/usePWAInstall';
import { PWAInstallButton } from './PWAInstallButton';

export const DownloadAppBanner: React.FC = () => {
  const { isInstalled } = usePWAInstall();

  if (isInstalled) {
    return null;
  }

  return (
    <section className="mb-6 rounded-xl border border-sky-400/45 bg-gradient-to-r from-[#0F172A] via-[#0F2442] to-[#0F172A] dark:from-slate-900 dark:via-[#0F2442] dark:to-slate-900 p-4 sm:p-5 shadow-[0_0_24px_rgba(14,165,233,0.12)]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="Icono de la app API STUDIOS"
            className="h-11 w-11 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#0B1220] object-cover shrink-0"
          />
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-white">
              Descarga API STUDIOS en tu dispositivo
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300">
              <span>Instalación directa desde Google Chrome</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                Aprende sin internet
              </span>
            </p>
          </div>
        </div>

        <PWAInstallButton variant="chrome" />
      </div>
    </section>
  );
};
