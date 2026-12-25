import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { PROGRAMMING_LANGUAGES } from '../data/languages';
import { buildOfflineExam } from '../data/offlineCurriculum';
import { QUESTIONS_PER_RANK } from '../data/ranks';
import { useOnlineStatus } from '../lib/useOnlineStatus';
import { DifficultyLevel, ExamData } from '../types';

interface ExamArenaProps {
  initialLanguageId: string;
  initialLanguageName: string;
  initialTopic?: string;
  totalQuestionsAnswered: number;
  onRecordAnswer: (isCorrect: boolean) => void;
  onFinishExam: (summary: {
    languageId: string;
    languageName: string;
    difficulty: DifficultyLevel;
    correctCount: number;
    totalQuestions: number;
  }) => void;
  onGoToProfile: () => void;
  onReviewInTutor: (languageId: string, languageName: string) => void;
}

export const ExamArena: React.FC<ExamArenaProps> = ({
  initialLanguageId,
  initialLanguageName,
  initialTopic,
  totalQuestionsAnswered,
  onRecordAnswer,
  onFinishExam,
  onGoToProfile,
  onReviewInTutor,
}) => {
  const [selectedLangId, setSelectedLangId] = useState(initialLanguageId);
  const [customLangName, setCustomLangName] = useState(
    initialLanguageId === 'custom' ? initialLanguageName : '',
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Principiante');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [focusTopic, setFocusTopic] = useState(initialTopic || '');

  const [exam, setExam] = useState<ExamData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Active exam state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [userAnswers, setUserAnswers] = useState<number[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [showReview, setShowReview] = useState(true);

  const isOnline = useOnlineStatus();
  const activeLanguageName =
    selectedLangId === 'custom'
      ? customLangName.trim() || initialLanguageName
      : PROGRAMMING_LANGUAGES.find((l) => l.id === selectedLangId)?.name || initialLanguageName;

  const startExam = async () => {
    setIsLoading(true);
    setError('');
    setExam(null);
    setCurrentIndex(0);
    setSelectedOption(null);
    setUserAnswers([]);
    setCorrectCount(0);
    setFinished(false);

    if (!isOnline) {
      const localExam = buildOfflineExam(
        selectedLangId,
        activeLanguageName,
        difficulty,
        questionCount,
        focusTopic.trim() || undefined,
      );
      setExam(localExam);
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/ai/exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          languageName: activeLanguageName,
          difficulty,
          questionCount,
          focusTopic: focusTopic.trim() || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'No se pudo generar el examen.');
      }
      setExam(data as ExamData);
    } catch {
      const localExam = buildOfflineExam(
        selectedLangId,
        activeLanguageName,
        difficulty,
        questionCount,
        focusTopic.trim() || undefined,
      );
      setExam(localExam);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectOption = (optionIndex: number) => {
    if (!exam || selectedOption !== null) return;
    const q = exam.questions[currentIndex];
    if (!q || optionIndex >= q.options.length) return;
    const isCorrect = optionIndex === q.correctIndex;
    setSelectedOption(optionIndex);
    setUserAnswers((prev) => {
      const copy = [...prev];
      copy[currentIndex] = optionIndex;
      return copy;
    });
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
    }
    onRecordAnswer(isCorrect);
  };

  const handleNextQuestion = () => {
    if (!exam || selectedOption === null) return;
    if (currentIndex + 1 < exam.questions.length) {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
    } else {
      setFinished(true);
      onFinishExam({
        languageId: selectedLangId,
        languageName: activeLanguageName,
        difficulty,
        correctCount,
        totalQuestions: exam.questions.length,
      });
    }
  };

  // Keyboard shortcuts: 1-4 / A-D to answer, Enter for next question
  useEffect(() => {
    if (!exam || finished || isLoading) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (selectedOption === null) {
        const keyMap: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3,
        };
        const idx = keyMap[e.key.toLowerCase()];
        if (idx !== undefined) {
          e.preventDefault();
          handleSelectOption(idx);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleNextQuestion();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exam, finished, isLoading, selectedOption, currentIndex, correctCount]);

  if (!exam && !isLoading) {
    return (
      <div className="mx-auto max-w-[820px] px-4 py-10 sm:px-6 animate-fade-in">
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-7 sm:p-10">
          <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#0284C7] dark:text-sky-400">
            <span>Evaluación · 1 rango cada {QUESTIONS_PER_RANK} preguntas</span>
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                Disponible sin internet
              </span>
            )}
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100">
            Exámenes de programación
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-400">
            {isOnline
              ? 'Pon a prueba lo que estás aprendiendo con preguntas creadas al instante. Al responder cada bloque de 5 preguntas desbloquearás un nuevo rango en tu perfil.'
              : 'Estás en modo sin internet: los exámenes se generan localmente en tu dispositivo y tu progreso de rangos se guarda al instante.'}
          </p>

          <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exam-lang"
                className="block text-sm font-medium text-[#0F172A] dark:text-slate-200"
              >
                Lenguaje
              </label>
              <select
                id="exam-lang"
                value={selectedLangId}
                onChange={(e) => setSelectedLangId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-950 px-3 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
              >
                {selectedLangId === 'custom' && (
                  <option value="custom">{customLangName || initialLanguageName}</option>
                )}
                {PROGRAMMING_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="exam-difficulty"
                className="block text-sm font-medium text-[#0F172A] dark:text-slate-200"
              >
                Dificultad
              </label>
              <select
                id="exam-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-950 px-3 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
              >
                <option value="Principiante">Principiante</option>
                <option value="Intermedio">Intermedio</option>
                <option value="Avanzado">Avanzado</option>
              </select>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#0F172A] dark:text-slate-200">
                Cantidad de preguntas
              </span>
              <div className="mt-1.5 flex gap-2">
                {[5, 10, 15].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setQuestionCount(num)}
                    className={`flex-1 min-h-[42px] rounded-lg border text-sm font-semibold tabular-nums cursor-pointer transition-colors ${
                      questionCount === num
                        ? 'border-[#0284C7] bg-[#0284C7] text-white'
                        : 'border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-950 text-[#334155] dark:text-slate-300 hover:border-[#94A3B8]'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="exam-topic"
                className="block text-sm font-medium text-[#0F172A] dark:text-slate-200"
              >
                Tema específico{' '}
                <span className="font-normal text-[#64748B] dark:text-slate-500">(opcional)</span>
              </label>
              <input
                id="exam-topic"
                type="text"
                value={focusTopic}
                onChange={(e) => setFocusTopic(e.target.value)}
                placeholder="Ej. condicionales, arreglos, funciones"
                maxLength={80}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-950 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>
          </div>

          {selectedLangId === 'custom' && (
            <div className="mt-4">
              <label
                htmlFor="exam-custom-name"
                className="block text-sm font-medium text-[#0F172A] dark:text-slate-200"
              >
                Nombre del lenguaje personalizado
              </label>
              <input
                id="exam-custom-name"
                type="text"
                value={customLangName}
                onChange={(e) => setCustomLangName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-950 px-3.5 py-2 text-sm text-[#0F172A] dark:text-slate-100"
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
                onClick={() => void startExam()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#B91C1C]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Reintentar
              </button>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] dark:border-slate-800 pt-6">
            <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
              Llevas {totalQuestionsAnswered}{' '}
              {totalQuestionsAnswered === 1 ? 'pregunta respondida' : 'preguntas respondidas'} en
              total.
            </p>
            <button
              type="button"
              onClick={() => void startExam()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0284C7] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer hover:bg-[#0369A1] transition-colors whitespace-nowrap shrink-0"
            >
              Generar examen de {activeLanguageName}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[820px] px-4 py-16 text-center sm:px-6">
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-12">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#0284C7]" aria-hidden="true" />
          <h2 className="font-display mt-5 text-xl font-semibold text-[#0F172A] dark:text-slate-100">
            Creando examen de {activeLanguageName}
          </h2>
          <p className="mt-2 text-sm text-[#475569] dark:text-slate-400">
            Generando {questionCount} preguntas de nivel {difficulty} con explicaciones paso a paso.
          </p>
        </div>
      </div>
    );
  }

  if (!exam) return null;

  if (finished) {
    const accuracy = Math.round((correctCount / exam.questions.length) * 100);
    return (
      <div className="mx-auto max-w-[820px] px-4 py-10 sm:px-6 animate-fade-in">
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-7 sm:p-10">
          <div className="text-center">
            <p className="text-xs font-medium text-[#059669] dark:text-emerald-400">
              Examen completado
            </p>
            <h1 className="font-display mt-2 text-3xl font-bold text-[#0F172A] dark:text-slate-100">
              {exam.title}
            </h1>

            <div className="mt-7 grid grid-cols-3 gap-4 border-y border-[#E2E8F0] dark:border-slate-800 py-6">
              <div>
                <p className="font-display text-3xl font-bold text-[#0F172A] dark:text-slate-100 tabular-nums">
                  {correctCount}/{exam.questions.length}
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                  Respuestas correctas
                </p>
              </div>
              <div>
                <p className="font-display text-3xl font-bold text-[#0284C7] dark:text-sky-400 tabular-nums">
                  {accuracy}%
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">Precisión</p>
              </div>
              <div>
                <p className="font-display text-3xl font-bold text-[#D97706] tabular-nums">
                  +{exam.questions.length}
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                  Progreso de rango
                </p>
              </div>
            </div>

            <p className="mt-5 text-sm text-[#475569] dark:text-slate-300">
              {accuracy >= 80
                ? 'Excelente dominio del tema. Estás listo para el siguiente nivel o un nuevo lenguaje.'
                : accuracy >= 50
                  ? 'Buen avance. Revisa abajo tus respuestas para afianzar los conceptos pendientes.'
                  : 'Buen intento para empezar. Revisa las explicaciones y repasa el tema con tu tutor de IA.'}
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onReviewInTutor(selectedLangId, activeLanguageName)}
                className="min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-800 px-5 py-2 text-sm font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400"
              >
                Repasar en tutor IA
              </button>
              <button
                type="button"
                onClick={() => {
                  setExam(null);
                  setFinished(false);
                }}
                className="min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-800 px-5 py-2 text-sm font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400"
              >
                Hacer otro examen
              </button>
              <button
                type="button"
                onClick={onGoToProfile}
                className="min-h-[42px] rounded-lg bg-[#0284C7] px-5 py-2 text-sm font-semibold text-white cursor-pointer hover:bg-[#0369A1]"
              >
                Ver mi perfil y rango
              </button>
            </div>
          </div>

          {/* Complete answer-by-answer review */}
          <div className="mt-8 border-t border-[#E2E8F0] dark:border-slate-800 pt-6">
            <button
              type="button"
              onClick={() => setShowReview((s) => !s)}
              className="flex w-full items-center justify-between text-left font-display text-base font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer"
            >
              <span>Revisión de respuestas ({exam.questions.length})</span>
              {showReview ? (
                <ChevronUp className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
              )}
            </button>

            {showReview && (
              <div className="mt-4 space-y-4">
                {exam.questions.map((q, idx) => {
                  const chosen = userAnswers[idx];
                  const wasRight = chosen === q.correctIndex;
                  return (
                    <div
                      key={`${idx}-${q.question}`}
                      className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/60 p-4 text-left"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                          {idx + 1}. {q.question}
                        </p>
                        {wasRight ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] dark:text-emerald-400 shrink-0">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Correcta
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] dark:text-red-400 shrink-0">
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            Incorrecta
                          </span>
                        )}
                      </div>

                      {!wasRight && chosen !== undefined && (
                        <p className="mt-2 text-xs text-[#991B1B] dark:text-red-300">
                          Tu respuesta: {q.options[chosen]}
                        </p>
                      )}
                      <p className="mt-1 text-xs font-medium text-[#065F46] dark:text-emerald-300">
                        Respuesta correcta: {q.options[q.correctIndex]}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                        {q.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const currentQ = exam.questions[currentIndex];
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === currentQ.correctIndex;

  return (
    <div className="mx-auto max-w-[820px] px-4 py-8 sm:px-6 animate-fade-in">
      <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-6 sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-[#0284C7] dark:text-sky-400">
            {activeLanguageName} · {difficulty}
          </p>
          <p className="font-mono text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
            Pregunta {currentIndex + 1} de {exam.questions.length} · Aciertos: {correctCount}
          </p>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-slate-800">
          <div
            className="h-full bg-[#0284C7] transition-all duration-300"
            style={{
              width: `${((currentIndex + (isAnswered ? 1 : 0)) / exam.questions.length) * 100}%`,
            }}
          />
        </div>

        <h2 className="font-display mt-6 text-xl font-bold leading-snug text-[#0F172A] dark:text-slate-100 sm:text-2xl">
          {currentQ.question}
        </h2>

        {currentQ.codeSnippet && (
          <pre className="mt-4 overflow-x-auto rounded-lg bg-[#0F172A] dark:bg-slate-950 border border-transparent dark:border-slate-800 p-4 font-mono text-[13px] leading-relaxed text-slate-100">
            <code>{currentQ.codeSnippet}</code>
          </pre>
        )}

        <div className="mt-6 space-y-2.5">
          {currentQ.options.map((opt, idx) => {
            let classes =
              'border-[#E2E8F0] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-950 text-[#0F172A] dark:text-slate-100 hover:border-[#0284C7] hover:bg-[#F8FAFC] dark:hover:bg-slate-800';
            if (isAnswered) {
              if (idx === currentQ.correctIndex) {
                classes =
                  'border-[#059669] bg-[#ECFDF5] dark:bg-emerald-950/40 text-[#065F46] dark:text-emerald-300';
              } else if (idx === selectedOption) {
                classes =
                  'border-[#DC2626] bg-[#FEF2F2] dark:bg-red-950/40 text-[#991B1B] dark:text-red-300';
              } else {
                classes =
                  'border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/50 text-[#94A3B8] dark:text-slate-500';
              }
            }

            return (
              <button
                key={`${idx}-${opt}`}
                type="button"
                disabled={isAnswered}
                onClick={() => handleSelectOption(idx)}
                className={`flex w-full min-h-[52px] items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors ${
                  isAnswered ? 'cursor-default' : 'cursor-pointer'
                } ${classes}`}
              >
                <div className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold opacity-70 pt-0.5">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span>{opt}</span>
                </div>
                {isAnswered && idx === currentQ.correctIndex && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669]" aria-hidden="true" />
                )}
                {isAnswered && idx === selectedOption && idx !== currentQ.correctIndex && (
                  <XCircle className="h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        <p className="mt-3 text-[11px] text-[#94A3B8] dark:text-slate-500">
          Atajos: teclas 1–4 o A–D para responder · Enter para avanzar
        </p>

        {isAnswered && (
          <div
            className={`mt-4 rounded-lg border p-4 text-sm leading-relaxed ${
              isCorrect
                ? 'border-[#A7F3D0] dark:border-emerald-900 bg-[#ECFDF5] dark:bg-emerald-950/40 text-[#065F46] dark:text-emerald-200'
                : 'border-[#FECACA] dark:border-red-900 bg-[#FEF2F2] dark:bg-red-950/40 text-[#991B1B] dark:text-red-200'
            }`}
          >
            <p className="font-semibold">
              {isCorrect ? 'Respuesta correcta' : 'Respuesta incorrecta'}
            </p>
            <p className="mt-1">{currentQ.explanation}</p>
          </div>
        )}

        <div className="mt-7 flex items-center justify-between gap-4 border-t border-[#E2E8F0] dark:border-slate-800 pt-5">
          <button
            type="button"
            onClick={() => {
              setExam(null);
              setFinished(false);
            }}
            className="text-xs font-medium text-[#64748B] dark:text-slate-400 cursor-pointer hover:text-[#0F172A] dark:hover:text-white"
          >
            Cancelar examen
          </button>

          <button
            type="button"
            disabled={!isAnswered}
            onClick={handleNextQuestion}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0284C7] px-5 py-2 text-sm font-semibold text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            {currentIndex + 1 < exam.questions.length ? 'Siguiente pregunta' : 'Finalizar examen'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
