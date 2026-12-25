import React from 'react';
import { BookOpen, ClipboardCheck, WifiOff } from 'lucide-react';

interface OnlineRequiredGateProps {
  title: string;
  description: string;
  onGoToLearn: () => void;
  onGoToExams: () => void;
  onGoToCatalog?: () => void;
}

export const OnlineRequiredGate: React.FC<OnlineRequiredGateProps> = ({
  title,
  description,
  onGoToLearn,
  onGoToExams,
  onGoToCatalog,
}) => {
  return (
    <div className="mx-auto max-w-[760px] px-4 py-14 sm:px-6 animate-fade-in">
      <div className="rounded-2xl border border-[#CBD5E1] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900/95 p-8 sm:p-10 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/10 text-amber-500 dark:text-amber-300">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </div>

        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-300">
          Requiere conexión a internet
        </p>
        <h1 className="font-display mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100">
          {title}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#475569] dark:text-slate-300">
          {description}
        </p>

        <div className="mt-6 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300">
          Mientras tanto, todo lo de <strong>aprender a programar</strong> sigue disponible sin internet: 54 lenguajes, lecciones paso a paso, tutor local, notas y exámenes.
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoToLearn}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0284C7] px-5 py-2 text-sm font-semibold text-white cursor-pointer hover:bg-[#0369A1] transition-colors"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Aprender sin internet
          </button>
          <button
            type="button"
            onClick={onGoToExams}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-800 px-5 py-2 text-sm font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors"
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Exámenes sin internet
          </button>
          {onGoToCatalog && (
            <button
              type="button"
              onClick={onGoToCatalog}
              className="min-h-[42px] rounded-lg px-4 py-2 text-sm font-medium text-[#64748B] dark:text-slate-400 cursor-pointer hover:text-[#0F172A] dark:hover:text-white transition-colors"
            >
              Ver lenguajes
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
