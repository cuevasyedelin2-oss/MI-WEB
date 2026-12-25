import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { OnboardingAnswer, OnboardingRecommendation } from '../types';
import { findLanguageById } from '../data/languages';
import { buildOfflineRecommendation } from '../data/offlineCurriculum';
import { useOnlineStatus } from '../lib/useOnlineStatus';

interface OnboardingInterviewProps {
  userName: string;
  onComplete: (
    answers: OnboardingAnswer[],
    recommendation: OnboardingRecommendation,
  ) => void;
  onSelectLanguage: (languageId: string) => void;
  onSkipToCatalog: () => void;
}

const INTERVIEW_QUESTIONS = [
  {
    id: 'goal',
    title: '¿Qué te gustaría construir o lograr con la programación?',
    subtitle: 'Esto ayuda al tutor a elegir el punto de partida más útil para ti.',
    options: [
      'Crear páginas y aplicaciones web',
      'Crear aplicaciones móviles',
      'Inteligencia artificial y análisis de datos',
      'Videojuegos y experiencias interactivas',
      'Automatización, servidores o ciberseguridad',
      'Aprender desde cero por curiosidad',
    ],
  },
  {
    id: 'experience',
    title: '¿Cuál es tu nivel actual programando?',
    subtitle: 'Ajustaremos la velocidad y profundidad de las explicaciones.',
    options: [
      'Ninguno, empiezo completamente desde cero',
      'Básico, entiendo variables y condiciones simples',
      'Intermedio, ya he creado proyectos pequeños',
      'Avanzado, quiero dominar otro lenguaje o paradigma',
    ],
  },
  {
    id: 'style',
    title: '¿Cómo prefieres aprender cada tema nuevo?',
    subtitle: 'El tutor IA adaptará cada lección y examen a tu ritmo.',
    options: [
      'Con ejemplos cortos y muy visuales',
      'Paso a paso con ejercicios guiados',
      'Directo al código con retos prácticos',
      'Explicando primero la lógica y fundamentos',
    ],
  },
  {
    id: 'time',
    title: '¿Cuánto tiempo planeas practicar cada día?',
    subtitle: 'Te ayudará a organizar sesiones realistas y avanzar de rango.',
    options: [
      '10 a 15 minutos al día',
      '30 minutos al día',
      '1 hora al día',
      'Más de 1 hora al día',
    ],
  },
];

export const OnboardingInterview: React.FC<OnboardingInterviewProps> = ({
  userName,
  onComplete,
  onSelectLanguage,
  onSkipToCatalog,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [customNote, setCustomNote] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [recommendation, setRecommendation] = useState<OnboardingRecommendation | null>(null);

  const isOnline = useOnlineStatus();
  const currentQ = INTERVIEW_QUESTIONS[stepIndex];
  const currentValue = selectedAnswers[currentQ?.id] || '';
  const isLastStep = stepIndex === INTERVIEW_QUESTIONS.length - 1;

  const submitInterview = async (finalAnswers: OnboardingAnswer[]) => {
    setIsLoading(true);
    setError('');
    if (!isOnline) {
      const offlineRec = buildOfflineRecommendation(userName, finalAnswers);
      setRecommendation(offlineRec);
      onComplete(finalAnswers, offlineRec);
      setIsLoading(false);
      return;
    }
    try {
      const response = await fetch('/api/ai/onboarding-recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userName,
          answers: finalAnswers,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'No se pudo obtener la recomendación de la IA.');
      }
      const rec = data as OnboardingRecommendation;
      setRecommendation(rec);
      onComplete(finalAnswers, rec);
    } catch {
      const offlineRec = buildOfflineRecommendation(userName, finalAnswers);
      setRecommendation(offlineRec);
      onComplete(finalAnswers, offlineRec);
    } finally {
      setIsLoading(false);
    }
  };

  const buildAnswers = (): OnboardingAnswer[] => {
    const builtAnswers: OnboardingAnswer[] = INTERVIEW_QUESTIONS.map((q) => ({
      question: q.title,
      answer: selectedAnswers[q.id] || '',
    }));
    if (customNote.trim()) {
      builtAnswers.push({
        question: 'Nota adicional del estudiante',
        answer: customNote.trim(),
      });
    }
    return builtAnswers;
  };

  const handleNext = () => {
    if (!currentValue) return;
    if (!isLastStep) {
      setStepIndex((i) => i + 1);
      return;
    }
    void submitInterview(buildAnswers());
  };

  if (recommendation) {
    return (
      <div className="mx-auto max-w-[920px] px-4 py-10 sm:px-6 animate-fade-in">
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-7 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-medium text-[#059669] dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Diagnóstico completado · Nivel {recommendation.experienceLevel}</span>
          </div>

          <h1 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100">
            Tu plan de inicio en API STUDIOS
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
            {recommendation.greeting}
          </p>
          <p className="mt-2 text-sm font-medium text-[#0F172A] dark:text-slate-100">
            Primer objetivo:{' '}
            <span className="font-normal text-[#475569] dark:text-slate-300">
              {recommendation.firstGoal}
            </span>
          </p>

          <h2 className="font-display mt-8 text-lg font-semibold text-[#0F172A] dark:text-slate-100">
            Lenguajes recomendados para ti
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {recommendation.reasons.map((item) => {
              const catalogLang = findLanguageById(item.id.toLowerCase());
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectLanguage(catalogLang ? catalogLang.id : 'python')}
                  className="group flex flex-col justify-between rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/70 p-5 text-left cursor-pointer hover:border-[#0284C7] dark:hover:border-sky-400 hover:bg-[#FFFFFF] dark:hover:bg-slate-800 transition-colors"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100 group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors">
                        {catalogLang?.name || item.language}
                      </span>
                      {catalogLang && (
                        <span className="text-xs text-[#64748B] dark:text-slate-400 whitespace-nowrap shrink-0">
                          {catalogLang.difficulty}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
                      {item.reason}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                    Empezar con {catalogLang?.name || item.language}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] dark:border-slate-800 pt-6">
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              También puedes elegir cualquiera de los 54 lenguajes disponibles en el catálogo.
            </p>
            <button
              type="button"
              onClick={onSkipToCatalog}
              className="rounded-lg bg-[#0F172A] dark:bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer hover:bg-[#1E293B] dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
            >
              Ver todos los lenguajes
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[780px] px-4 py-10 sm:px-6 animate-fade-in">
      <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-7 sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <p className="text-xs font-medium text-[#0284C7] dark:text-sky-400">
            Entrevista inicial con IA · Hola, {userName}
          </p>
          <span className="font-mono text-xs text-[#64748B] dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
            Pregunta {stepIndex + 1} de {INTERVIEW_QUESTIONS.length}
          </span>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-slate-800">
          <div
            className="h-full bg-[#0284C7] transition-all duration-300"
            style={{
              width: `${((stepIndex + 1) / INTERVIEW_QUESTIONS.length) * 100}%`,
            }}
          />
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#0284C7]" aria-hidden="true" />
            <h2 className="font-display mt-5 text-xl font-semibold text-[#0F172A] dark:text-slate-100">
              Analizando tus respuestas
            </h2>
            <p className="mt-2 max-w-md text-sm text-[#475569] dark:text-slate-400">
              El tutor de IA está preparando tu diagnóstico y seleccionando los mejores lenguajes
              de programación para empezar.
            </p>
          </div>
        ) : (
          <>
            <h1 className="font-display mt-7 text-2xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100 sm:text-3xl">
              {currentQ.title}
            </h1>
            <p className="mt-2 text-sm text-[#475569] dark:text-slate-400">{currentQ.subtitle}</p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {currentQ.options.map((opt) => {
                const selected = currentValue === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      setSelectedAnswers((prev) => ({
                        ...prev,
                        [currentQ.id]: opt,
                      }))
                    }
                    className={`min-h-[52px] rounded-lg border px-4 py-3 text-left text-sm font-medium cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#0284C7] dark:border-sky-400 bg-[#0284C7]/5 dark:bg-sky-500/15 text-[#0F172A] dark:text-white'
                        : 'border-[#E2E8F0] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-950 text-[#334155] dark:text-slate-300 hover:border-[#94A3B8] hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {isLastStep && (
              <div className="mt-6">
                <label
                  htmlFor="interview-extra"
                  className="block text-sm font-medium text-[#0F172A] dark:text-slate-200"
                >
                  ¿Hay algún lenguaje o meta específica que tengas en mente?{' '}
                  <span className="font-normal text-[#64748B] dark:text-slate-500">(opcional)</span>
                </label>
                <input
                  id="interview-extra"
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Ejemplo: Me interesa hacer bots o apps con Python"
                  maxLength={140}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-950 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FCA5A5] dark:border-red-900 bg-[#FEF2F2] dark:bg-red-950/40 p-4 text-sm text-[#991B1B] dark:text-red-200"
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void submitInterview(buildAnswers())}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#B91C1C]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reintentar
                </button>
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] dark:border-slate-800 pt-6">
              <div className="flex items-center gap-4">
                {stepIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] dark:text-slate-300 cursor-pointer hover:text-[#0F172A] dark:hover:text-white"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Anterior
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSkipToCatalog}
                  className="text-sm font-medium text-[#64748B] dark:text-slate-400 cursor-pointer hover:text-[#0F172A] dark:hover:text-white underline-offset-4 hover:underline"
                >
                  Ir directo al catálogo
                </button>
              </div>

              <button
                type="button"
                disabled={!currentValue}
                onClick={handleNext}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0284C7] px-5 py-2 text-sm font-semibold text-white cursor-pointer hover:bg-[#0369A1] disabled:cursor-not-allowed disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{isLastStep ? 'Ver recomendaciones' : 'Siguiente pregunta'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
