import React from 'react';
import { Snowflake } from 'lucide-react';
import { AppView } from '../types';
import { RankTier } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

const BULB_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#38bdf8'];

interface AppHeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  userName: string;
  currentRank: RankTier;
  isOnline?: boolean;
}

const ONLINE_ONLY_VIEWS = new Set<AppView>(['model', 'leaderboard', 'wheel']);

const NAV_ITEMS: Array<{ view: AppView; label: string }> = [
  { view: 'catalog', label: 'Lenguajes' },
  { view: 'learn', label: 'Aprender' },
  { view: 'exam', label: 'Exámenes' },
  { view: 'model', label: 'Modelar' },
  { view: 'leaderboard', label: 'Ranking' },
  { view: 'profile', label: 'Perfil' },
];

export const AppHeader: React.FC<AppHeaderProps> = ({
  currentView,
  onNavigate,
  userName,
  currentRank,
  isOnline = true,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF]/95 dark:bg-[#0B1528]/95 backdrop-blur-sm">
      <div aria-hidden="true" className="holiday-garland h-[3px] w-full" />
      <div
        aria-hidden="true"
        className="pointer-events-none relative flex h-0 w-full items-start justify-around overflow-visible px-2"
      >
        {Array.from({ length: 18 }, (_, i) => {
          const color = BULB_COLORS[i % BULB_COLORS.length];
          return (
            <span
              key={i}
              className="christmas-bulb h-2 w-2 rounded-full"
              style={{
                backgroundColor: color,
                boxShadow: `0 0 8px 2px ${color}`,
                animationDelay: `${(i * 0.35) % 2.8}s`,
                marginTop: i % 2 === 0 ? '-1px' : '2px',
              }}
            />
          );
        })}
      </div>
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand lockup with official logo */}
        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#0F172A] dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] rounded-sm"
        >
          <img
            src="/src/assets/images/api_studio_logo_mark_1798165359518.jpg"
            alt="Logo de API STUDIOS"
            className="h-9 w-9 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#0B1220] object-cover shrink-0"
          />
          <span className="flex items-center gap-1.5">
            <span>API STUDIOS</span>
            <span className="hidden sm:inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-400/10 px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wide text-amber-500 dark:text-amber-300">
              <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
              Navidad
            </span>
          </span>
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.view;
            const lockedOffline = !isOnline && ONLINE_ONLY_VIEWS.has(item.view);
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                title={lockedOffline ? 'Requiere conexión a internet' : undefined}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] rounded-sm ${
                  active
                    ? 'text-[#0284C7] dark:text-sky-400 font-semibold'
                    : lockedOffline
                      ? 'text-[#94A3B8] dark:text-slate-500 hover:text-[#475569] dark:hover:text-slate-300'
                      : 'text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[19px] h-0.5 bg-[#0284C7] dark:bg-sky-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install App + Christmas Wheel icon button + user & rank action */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={() => onNavigate('wheel')}
            aria-label="Ruleta de Navidad"
            title={!isOnline ? 'Ruleta de Navidad (requiere internet)' : 'Ruleta de Navidad'}
            aria-current={currentView === 'wheel' ? 'page' : undefined}
            className={`group relative flex h-10 w-10 items-center justify-center rounded-full border cursor-pointer transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              !isOnline
                ? 'border-slate-600/60 bg-[#0B1220] opacity-50 hover:opacity-80'
                : currentView === 'wheel'
                  ? 'border-amber-400 bg-amber-400/20 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                  : 'border-amber-400/50 bg-[#0B1220] hover:border-amber-300 hover:shadow-[0_0_14px_rgba(251,191,36,0.35)]'
            }`}
          >
            {/* Tiny golden pointer triangle */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 h-0 w-0 border-l-[4px] border-r-[4px] border-t-[6px] border-l-transparent border-r-transparent border-t-amber-300 z-10"
            />
            <svg
              viewBox="0 0 32 32"
              className="h-7 w-7 transition-transform duration-500 group-hover:rotate-90"
              aria-hidden="true"
            >
              <circle cx="16" cy="16" r="14.5" fill="#0B1220" stroke="#FBBF24" strokeWidth="2" />
              <path d="M16 16 L16 3 A13 13 0 0 1 25.19 6.81 Z" fill="#DC2626" />
              <path d="M16 16 L25.19 6.81 A13 13 0 0 1 29 16 Z" fill="#D97706" />
              <path d="M16 16 L29 16 A13 13 0 0 1 25.19 25.19 Z" fill="#059669" />
              <path d="M16 16 L25.19 25.19 A13 13 0 0 1 16 29 Z" fill="#0284C7" />
              <path d="M16 16 L16 29 A13 13 0 0 1 6.81 25.19 Z" fill="#DC2626" />
              <path d="M16 16 L6.81 25.19 A13 13 0 0 1 3 16 Z" fill="#059669" />
              <path d="M16 16 L3 16 A13 13 0 0 1 6.81 6.81 Z" fill="#7C3AED" />
              <path d="M16 16 L6.81 6.81 A13 13 0 0 1 16 3 Z" fill="#D97706" />
              <circle cx="16" cy="16" r="3.5" fill="#0B1220" stroke="#FDE68A" strokeWidth="1.5" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-2 rounded-lg bg-[#0F172A] dark:bg-sky-600 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#1E293B] dark:hover:bg-sky-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:ring-offset-2"
          >
            <span className="max-w-[100px] sm:max-w-[120px] truncate">{userName}</span>
            <span aria-hidden="true" className="text-slate-400 dark:text-sky-200">
              ·
            </span>
            <span className="tabular-nums text-sky-300 dark:text-white">
              Rango {currentRank.level}
            </span>
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Navegación móvil"
        className="flex md:hidden items-center justify-around gap-0.5 overflow-x-auto border-t border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 px-1.5 py-2 text-[11px] font-medium"
      >
        {NAV_ITEMS.map((item) => {
          const active = currentView === item.view;
          const lockedOffline = !isOnline && ONLINE_ONLY_VIEWS.has(item.view);
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => onNavigate(item.view)}
              title={lockedOffline ? 'Requiere conexión a internet' : undefined}
              className={`min-h-[36px] px-2 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#0284C7]/10 dark:bg-sky-500/20 text-[#0284C7] dark:text-sky-300 font-semibold'
                  : lockedOffline
                    ? 'text-[#94A3B8] dark:text-slate-500'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
