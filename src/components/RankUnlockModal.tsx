import React, { useEffect } from 'react';
import { Award, X } from 'lucide-react';
import { RankTier } from '../types';

interface RankUnlockModalProps {
  rank: RankTier;
  userName: string;
  onClose: () => void;
  onViewProfile: () => void;
}

export const RankUnlockModal: React.FC<RankUnlockModalProps> = ({
  rank,
  userName,
  onClose,
  onViewProfile,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rank-unlock-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/70 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 p-7 text-center shadow-xl animate-modal-enter"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar aviso de rango"
          className="absolute right-4 top-4 rounded-md p-1 text-[#64748B] dark:text-slate-400 cursor-pointer hover:bg-[#F1F5F9] dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-[#FEF3C7] dark:bg-amber-950/50 text-[#D97706] dark:text-amber-400">
          <Award className="h-10 w-10" aria-hidden="true" />
        </div>

        <p className="mt-5 text-xs font-semibold text-[#D97706] dark:text-amber-400">
          Rango {rank.level} de 50 · {rank.group}
        </p>

        <h2
          id="rank-unlock-title"
          className="font-display mt-2 text-2xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100"
          style={{ textWrap: 'balance' }}
        >
          ¡Felicidades! Nuevo rango desbloqueado
        </h2>

        <div className="mt-5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/70 px-4 py-4">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Perfil {userName}</p>
          <p className="font-display mt-1 text-xl font-bold text-[#0284C7] dark:text-sky-400">
            Rango {rank.name}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
            {rank.description}
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onViewProfile}
            className="flex-1 min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400"
          >
            Ver mi perfil
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[42px] rounded-lg bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white cursor-pointer hover:bg-[#0369A1]"
          >
            Continuar
          </button>
        </div>
      </div>
    </div>
  );
};
