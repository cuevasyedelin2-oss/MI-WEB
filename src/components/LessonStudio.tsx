import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Square,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import {
  ChatMessage,
  DifficultyLevel,
  LessonContent,
} from '../types';
import { buildOfflineLesson, buildOfflineTutorReply } from '../data/offlineCurriculum';
import { useOnlineStatus } from '../lib/useOnlineStatus';

interface LessonStudioProps {
  languageId: string;
  languageName: string;
  level: DifficultyLevel;
  completedTopics: string[];
  cachedLesson?: LessonContent;
  savedNote: string;
  onCacheLesson: (languageKey: string, lesson: LessonContent) => void;
  onSaveNote: (languageKey: string, note: string) => void;
  onLessonCompleted: (languageId: string, topicTitle: string) => void;
  onChangeLevel: (level: DifficultyLevel) => void;
  onOpenCatalog: () => void;
  onTakeExam: (topic?: string) => void;
}

const TUTOR_BANNER = '/src/assets/images/academy_tutor_banner_1798163659552.jpg';

const TUTOR_VOICES = [
  { id: 'Kore', label: 'Clara (Kore)' },
  { id: 'Zephyr', label: 'Suave (Zephyr)' },
  { id: 'Puck', label: 'Dinámica (Puck)' },
  { id: 'Charon', label: 'Grave (Charon)' },
  { id: 'Fenrir', label: 'Firme (Fenrir)' },
] as const;

const VOICE_AUTO_STORAGE_KEY = 'api_studios_tutor_auto_voice';
const VOICE_NAME_STORAGE_KEY = 'api_studios_tutor_voice_name';

interface SpeechRecAltLike {
  transcript: string;
}

interface SpeechRecResultLike {
  0: SpeechRecAltLike;
  isFinal: boolean;
}

interface SpeechRecEventLike {
  results: ArrayLike<SpeechRecResultLike>;
}

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecCtor(): (new () => SpeechRecLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function base64ToAudioUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export const LessonStudio: React.FC<LessonStudioProps> = ({
  languageId,
  languageName,
  level,
  completedTopics,
  cachedLesson,
  savedNote,
  onCacheLesson,
  onSaveNote,
  onLessonCompleted,
  onChangeLevel,
  onOpenCatalog,
  onTakeExam,
}) => {
  const isOnline = useOnlineStatus();
  const cacheKey = `${languageId}:${languageName.toLowerCase()}:${level}`;
  const [lesson, setLesson] = useState<LessonContent | null>(cachedLesson || null);
  const [isLoadingLesson, setIsLoadingLesson] = useState(false);
  const [lessonError, setLessonError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [lessonMarkedDone, setLessonMarkedDone] = useState(false);
  const [topicInput, setTopicInput] = useState('');
  const [bannerFailed, setBannerFailed] = useState(false);

  // Sidebar tab: Tutor chat vs Personal notebook
  const [sidebarTab, setSidebarTab] = useState<'tutor' | 'notes'>('tutor');
  const [noteDraft, setNoteDraft] = useState(savedNote);
  const [noteSavedToast, setNoteSavedToast] = useState(false);

  // Tutor Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState('');

  // Tutor Voice (TTS + Mic) State
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(VOICE_AUTO_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [selectedVoice, setSelectedVoice] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(VOICE_NAME_STORAGE_KEY);
      return TUTOR_VOICES.some((v) => v.id === saved) ? (saved as string) : 'Kore';
    } catch {
      return 'Kore';
    }
  });
  const [loadingVoiceMsgId, setLoadingVoiceMsgId] = useState<string | null>(null);
  const [playingVoiceMsgId, setPlayingVoiceMsgId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState('');
  const [isListeningMic, setIsListeningMic] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlCacheRef = useRef<Map<string, string>>(new Map());
  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const micSupported = Boolean(getSpeechRecCtor());

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_AUTO_STORAGE_KEY, String(autoSpeak));
    } catch {
      // Ignore storage errors
    }
  }, [autoSpeak]);

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_NAME_STORAGE_KEY, selectedVoice);
    } catch {
      // Ignore storage errors
    }
  }, [selectedVoice]);

  const stopTutorAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setPlayingVoiceMsgId(null);
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      audioUrlCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      audioUrlCacheRef.current.clear();
    };
  }, []);

  const playTutorVoice = async (msgId: string, text: string, voiceOverride?: string) => {
    if (playingVoiceMsgId === msgId) {
      stopTutorAudio();
      return;
    }

    const activeVoice = voiceOverride || selectedVoice;
    const cacheKeyVoice = `${msgId}:${activeVoice}`;
    stopTutorAudio();
    setVoiceError('');

    if (!isOnline) {
      setVoiceError('La voz HD requiere internet. Puedes leer la lección y usar el tutor local sin conexión.');
      return;
    }

    try {
      let audioUrl = audioUrlCacheRef.current.get(cacheKeyVoice);
      if (!audioUrl) {
        setLoadingVoiceMsgId(msgId);
        const response = await fetch('/api/ai/tutor-voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voice: activeVoice }),
        });
        const data = await response.json();
        if (!response.ok || !data?.audioBase64) {
          throw new Error(data?.error || 'No se pudo generar la voz del tutor.');
        }
        audioUrl = base64ToAudioUrl(data.audioBase64, data.mimeType || 'audio/wav');
        audioUrlCacheRef.current.set(cacheKeyVoice, audioUrl);
      }

      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      audio.onended = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
        }
        setPlayingVoiceMsgId(null);
      };
      audio.onerror = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
        }
        setPlayingVoiceMsgId(null);
        setVoiceError('No se pudo reproducir el audio del tutor.');
      };

      setPlayingVoiceMsgId(msgId);
      await audio.play();
    } catch (err) {
      setPlayingVoiceMsgId(null);
      const isAutoplayBlock =
        err instanceof DOMException && err.name === 'NotAllowedError';
      if (isAutoplayBlock) {
        setVoiceError('Pulsa "Escuchar" en el mensaje para activar el audio.');
      } else {
        setVoiceError(
          err instanceof Error ? err.message : 'Error al reproducir la voz del tutor.',
        );
      }
    } finally {
      setLoadingVoiceMsgId((curr) => (curr === msgId ? null : curr));
    }
  };

  const toggleVoiceInput = () => {
    if (isListeningMic && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListeningMic(false);
      return;
    }

    const SpeechCtor = getSpeechRecCtor();
    if (!SpeechCtor) {
      setVoiceError('Tu navegador no permite dictado por voz. Prueba Chrome o Edge.');
      return;
    }

    setVoiceError('');
    stopTutorAudio();
    const recognition = new SpeechCtor();
    recognition.lang = 'es-ES';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognitionRef.current = recognition;

    const baseText = chatInput.trim();
    recognition.onresult = (event: SpeechRecEventLike) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0]?.transcript || '';
      }
      const next = baseText ? `${baseText} ${transcript.trim()}` : transcript.trim();
      setChatInput(next);
    };
    recognition.onerror = () => {
      setIsListeningMic(false);
      setVoiceError('No se pudo escuchar el micrófono. Revisa los permisos.');
    };
    recognition.onend = () => {
      setIsListeningMic(false);
    };

    try {
      setIsListeningMic(true);
      recognition.start();
    } catch {
      setIsListeningMic(false);
      setVoiceError('No se pudo iniciar el micrófono.');
    }
  };

  useEffect(() => {
    setNoteDraft(savedNote);
  }, [savedNote, languageId, languageName]);

  const seedChatForLesson = (targetLesson: LessonContent) => {
    stopTutorAudio();
    setVoiceError('');
    setChatMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        content: `Estoy listo para ayudarte con "${targetLesson.title}" en ${languageName}. Pregúntame cualquier duda o pega aquí tu intento del reto para revisarlo juntos.`,
        timestamp: new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setChatError('');
  };

  const fetchLesson = async (opts?: { topicHint?: string; numberOverride?: number }) => {
    setIsLoadingLesson(true);
    setLessonError('');
    setShowHint(false);
    setLessonMarkedDone(false);
    const targetLessonNumber = opts?.numberOverride ?? completedTopics.length + 1;

    if (!isOnline) {
      const localLesson = buildOfflineLesson(
        languageId,
        languageName,
        level,
        targetLessonNumber,
        opts?.topicHint,
        completedTopics,
      );
      setLesson(localLesson);
      onCacheLesson(cacheKey, localLesson);
      seedChatForLesson(localLesson);
      setIsLoadingLesson(false);
      return;
    }

    try {
      const response = await fetch('/api/ai/lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          languageName,
          level,
          lessonNumber: targetLessonNumber,
          topicHint: opts?.topicHint,
          completedTopics,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'No se pudo cargar la lección.');
      }
      const nextLesson = data as LessonContent;
      setLesson(nextLesson);
      onCacheLesson(cacheKey, nextLesson);
      seedChatForLesson(nextLesson);
    } catch {
      const localLesson = buildOfflineLesson(
        languageId,
        languageName,
        level,
        targetLessonNumber,
        opts?.topicHint,
        completedTopics,
      );
      setLesson(localLesson);
      onCacheLesson(cacheKey, localLesson);
      seedChatForLesson(localLesson);
    } finally {
      setIsLoadingLesson(false);
    }
  };

  useEffect(() => {
    if (cachedLesson) {
      setLesson(cachedLesson);
      setLessonError('');
      setShowHint(false);
      setLessonMarkedDone(completedTopics.includes(cachedLesson.title));
      seedChatForLesson(cachedLesson);
      return;
    }
    void fetchLesson();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveNotes = () => {
    onSaveNote(languageId === 'custom' ? `custom:${languageName.toLowerCase()}` : languageId, noteDraft);
    setNoteSavedToast(true);
    setTimeout(() => setNoteSavedToast(false), 1600);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = chatInput.trim();
    if (!msg || isSendingChat) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: msg,
      timestamp: new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }),
    };
    const updatedHistory = [...chatMessages, userMsg];
    setChatMessages(updatedHistory);
    setChatInput('');
    setChatError('');
    setIsSendingChat(true);

    if (!isOnline) {
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: buildOfflineTutorReply(languageId, languageName, lesson, msg),
        timestamp: new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
      setIsSendingChat(false);
      return;
    }

    try {
      const response = await fetch('/api/ai/tutor-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          languageName,
          lessonTitle: lesson?.title,
          messages: updatedHistory.map((m) => ({ role: m.role, content: m.content })),
          userMessage: msg,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'El tutor no pudo responder.');
      }
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
      if (autoSpeak) {
        void playTutorVoice(assistantMsg.id, assistantMsg.content);
      }
    } catch {
      const fallbackMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: buildOfflineTutorReply(languageId, languageName, lesson, msg),
        timestamp: new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleCompleteAndNext = () => {
    if (!lesson) return;
    if (!lessonMarkedDone) {
      onLessonCompleted(languageId, lesson.title);
      setLessonMarkedDone(true);
    }
    void fetchLesson({
      topicHint: lesson.nextTopicSuggestion,
      numberOverride: completedTopics.length + 2,
    });
  };

  const handleCustomTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const t = topicInput.trim();
    if (!t) return;
    void fetchLesson({ topicHint: t });
    setTopicInput('');
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] dark:border-slate-800 pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#0284C7] dark:text-sky-400">
            <span>
              Tutor paso a paso · {completedTopics.length}{' '}
              {completedTopics.length === 1 ? 'lección completada' : 'lecciones completadas'}
            </span>
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                Modo sin internet activo
              </span>
            )}
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#0F172A] dark:text-slate-100">
              {languageName}
            </h1>
            <button
              type="button"
              onClick={onOpenCatalog}
              className="text-xs font-medium text-[#64748B] dark:text-slate-400 underline underline-offset-4 cursor-pointer hover:text-[#0284C7] dark:hover:text-sky-400"
            >
              Cambiar lenguaje
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Level selector */}
          <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 p-1">
            {(['Principiante', 'Intermedio', 'Avanzado'] as DifficultyLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onChangeLevel(lvl)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  level === lvl
                    ? 'bg-[#FFFFFF] dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-sm'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void fetchLesson()}
            disabled={isLoadingLesson}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoadingLesson ? 'animate-spin' : ''}`} aria-hidden="true" />
            Nueva lección
          </button>

          <button
            type="button"
            onClick={() => onTakeExam(lesson?.title)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F172A] dark:bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#1E293B] dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Hacer examen
          </button>
        </div>
      </div>

      {/* Main 2-Zone Sandbox Layout (65% / 35%) */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Zone: Interactive Lesson Stage */}
        <section className="space-y-6 lg:col-span-8">
          <form onSubmit={handleCustomTopic} className="flex gap-2">
            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder={`¿Quieres estudiar un tema específico de ${languageName}? (ej. bucles, funciones, APIs)`}
              maxLength={80}
              className="flex-1 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 px-3.5 py-2 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
            />
            <button
              type="submit"
              disabled={!topicInput.trim() || isLoadingLesson}
              className="min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400 disabled:opacity-40 whitespace-nowrap shrink-0 transition-colors"
            >
              Generar tema
            </button>
          </form>

          {isLoadingLesson ? (
            <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-12 text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#0284C7]" aria-hidden="true" />
              <h2 className="font-display mt-4 text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                Preparando tu lección de {languageName}
              </h2>
              <p className="mt-1 text-sm text-[#475569] dark:text-slate-400">
                El tutor de IA está organizando la explicación, los ejemplos de código y tu reto.
              </p>
            </div>
          ) : lessonError ? (
            <div className="rounded-xl border border-[#FCA5A5] dark:border-red-900 bg-[#FEF2F2] dark:bg-red-950/40 p-8 text-center">
              <h2 className="font-display text-lg font-semibold text-[#991B1B] dark:text-red-300">
                No se pudo cargar la lección
              </h2>
              <p className="mt-2 text-sm text-[#7F1D1D] dark:text-red-200">{lessonError}</p>
              <button
                type="button"
                onClick={() => void fetchLesson()}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white cursor-pointer hover:bg-[#B91C1C]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Intentar de nuevo
              </button>
            </div>
          ) : lesson ? (
            <article className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 p-6 sm:p-8">
              <div className="border-b border-[#E2E8F0] dark:border-slate-800 pb-5">
                <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                  Lección {completedTopics.length + 1} · {level} · {lesson.estimatedMinutes} min
                </p>
                <h2 className="font-display mt-1.5 text-2xl font-bold text-[#0F172A] dark:text-slate-100">
                  {lesson.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
                  {lesson.objective}
                </p>
              </div>

              {completedTopics.length === 0 && !bannerFailed && (
                <div className="mt-5 overflow-hidden rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800">
                  <img
                    src={TUTOR_BANNER}
                    alt="Diagrama ilustrativo de flujo lógico en programación"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerFailed(true)}
                    className="h-40 w-full object-cover"
                  />
                </div>
              )}

              <div className="mt-6 space-y-6">
                {lesson.steps.map((step, idx) => (
                  <div
                    key={`${step.heading}-${idx}`}
                    className="border-b border-[#F1F5F9] dark:border-slate-800 pb-6 last:border-none last:pb-0"
                  >
                    <p className="font-mono text-xs font-medium text-[#0284C7] dark:text-sky-400 tabular-nums">
                      Paso 0{idx + 1}.
                    </p>
                    <h3 className="font-display mt-1 text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                      {step.heading}
                    </h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#334155] dark:text-slate-300 whitespace-pre-line">
                      {step.explanation}
                    </p>

                    {step.code && step.code.trim().length > 0 && (
                      <pre className="mt-3 overflow-x-auto rounded-lg bg-[#0F172A] dark:bg-slate-950 border border-transparent dark:border-slate-800 p-4 font-mono text-[13px] leading-relaxed text-slate-100">
                        <code>{step.code}</code>
                      </pre>
                    )}

                    {step.tip && (
                      <p className="mt-3 rounded-lg bg-[#F8FAFC] dark:bg-slate-800/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                        <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                          Nota práctica:
                        </span>{' '}
                        {step.tip}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-7">
                <div className="flex items-center justify-between gap-2 pb-2">
                  <h3 className="font-display text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                    Ejemplo completo
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(lesson.fullCodeExample)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-[#475569] dark:text-slate-300 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiar código
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-lg bg-[#0F172A] dark:bg-slate-950 border border-transparent dark:border-slate-800 p-4 font-mono text-[13px] leading-relaxed text-slate-100">
                  <code>{lesson.fullCodeExample}</code>
                </pre>
              </div>

              <div className="mt-7 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/70 p-5">
                <p className="text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                  Mini reto práctico
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#0F172A] dark:text-slate-100">
                  {lesson.challenge.prompt}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-slate-300 cursor-pointer hover:text-[#0F172A] dark:hover:text-white"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                    {showHint ? 'Ocultar pista' : 'Ver pista'}
                  </button>
                </div>
                {showHint && (
                  <p className="mt-2.5 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                    <span className="font-semibold text-[#0F172A] dark:text-slate-100">Pista:</span>{' '}
                    {lesson.challenge.hint}
                  </p>
                )}
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] dark:border-slate-800 pt-5">
                <button
                  type="button"
                  onClick={() => {
                    if (!lessonMarkedDone) {
                      onLessonCompleted(languageId, lesson.title);
                      setLessonMarkedDone(true);
                    }
                  }}
                  disabled={lessonMarkedDone}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#059669] hover:text-[#059669] disabled:border-[#059669] disabled:text-[#059669] dark:disabled:text-emerald-400 disabled:cursor-default transition-colors"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {lessonMarkedDone ? 'Lección completada' : 'Marcar como completada'}
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTakeExam(lesson.title)}
                    className="min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors whitespace-nowrap"
                  >
                    Examen de este tema
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteAndNext}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1] transition-colors whitespace-nowrap"
                  >
                    Siguiente lección
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ) : null}
        </section>

        {/* Right Zone: Tabbed AI Tutor Chat & Personal Notebook */}
        <aside className="flex flex-col rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#FFFFFF] dark:bg-slate-900 lg:sticky lg:top-20 lg:col-span-4 lg:h-[calc(100vh-110px)] lg:max-h-[760px]">
          <div className="border-b border-[#E2E8F0] dark:border-slate-800 p-3">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setSidebarTab('tutor')}
                className={`rounded-md py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                  sidebarTab === 'tutor'
                    ? 'bg-[#FFFFFF] dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-sm'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                Tutor IA
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('notes')}
                className={`rounded-md py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                  sidebarTab === 'notes'
                    ? 'bg-[#FFFFFF] dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-sm'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                Mis notas
              </button>
            </div>
          </div>

          {sidebarTab === 'tutor' ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] dark:border-slate-800 px-3 py-2 bg-[#F8FAFC] dark:bg-slate-950/50">
                <button
                  type="button"
                  onClick={() => {
                    if (autoSpeak) {
                      stopTutorAudio();
                    }
                    setAutoSpeak((v) => !v);
                  }}
                  aria-pressed={autoSpeak}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    autoSpeak
                      ? 'border-[#0284C7] bg-[#0284C7]/10 text-[#0284C7] dark:border-sky-500/60 dark:bg-sky-500/15 dark:text-sky-300'
                      : 'border-[#CBD5E1] dark:border-slate-700 bg-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                  }`}
                >
                  {autoSpeak ? (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {autoSpeak ? 'Voz automática' : 'Voz manual'}
                </button>

                <label className="sr-only" htmlFor="tutor-voice-select">
                  Elegir voz del tutor
                </label>
                <select
                  id="tutor-voice-select"
                  value={selectedVoice}
                  onChange={(e) => {
                    stopTutorAudio();
                    setSelectedVoice(e.target.value);
                  }}
                  className="max-w-[145px] rounded-md border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-[#0F172A] dark:text-slate-200 focus:border-[#0284C7] focus:outline-none cursor-pointer"
                >
                  {TUTOR_VOICES.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {voice.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {chatMessages.map((msg) => {
                  const isLoadingVoice = loadingVoiceMsgId === msg.id;
                  const isPlayingVoice = playingVoiceMsgId === msg.id;
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'ml-6 bg-[#0284C7] text-white'
                          : 'mr-4 bg-[#F1F5F9] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <p
                          className={`text-[11px] tabular-nums ${
                            msg.role === 'user' ? 'text-sky-100' : 'text-[#64748B] dark:text-slate-400'
                          }`}
                        >
                          {msg.timestamp}
                        </p>
                        {msg.role === 'assistant' && (
                          <button
                            type="button"
                            onClick={() => void playTutorVoice(msg.id, msg.content)}
                            disabled={isLoadingVoice}
                            aria-label={
                              isPlayingVoice
                                ? 'Detener voz del tutor'
                                : 'Escuchar respuesta del tutor'
                            }
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                              isPlayingVoice
                                ? 'bg-[#0284C7] text-white'
                                : 'bg-[#E2E8F0] dark:bg-slate-700 text-[#0F172A] dark:text-slate-200 hover:bg-[#CBD5E1] dark:hover:bg-slate-600'
                            } disabled:opacity-60`}
                          >
                            {isLoadingVoice ? (
                              <>
                                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                                Generando voz...
                              </>
                            ) : isPlayingVoice ? (
                              <>
                                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                                Detener
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3 w-3" aria-hidden="true" />
                                Escuchar
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isSendingChat && (
                  <div className="mr-4 flex items-center gap-2 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 px-3.5 py-2.5 text-xs text-[#475569] dark:text-slate-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0284C7]" aria-hidden="true" />
                    Pensando respuesta...
                  </div>
                )}

                {chatError && (
                  <p
                    role="alert"
                    className="rounded-lg bg-[#FEF2F2] dark:bg-red-950/40 px-3 py-2 text-xs text-[#991B1B] dark:text-red-300"
                  >
                    {chatError}
                  </p>
                )}

                {voiceError && (
                  <p
                    role="alert"
                    className="rounded-lg bg-[#FEF3C7] dark:bg-amber-950/40 px-3 py-2 text-xs text-[#92400E] dark:text-amber-200"
                  >
                    {voiceError}
                  </p>
                )}
              </div>

              <form onSubmit={handleSendChat} className="border-t border-[#E2E8F0] dark:border-slate-800 p-3">
                {!isOnline && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {['Dame una pista', 'Dame un ejemplo', 'Error común'].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setChatInput(prompt)}
                        className="rounded border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-[#334155] dark:text-slate-300 hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-300 cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}
                {isListeningMic && (
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-[#0284C7] dark:text-sky-400">
                    <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" aria-hidden="true" />
                    Escuchando tu voz... pulsa el micrófono para detener.
                  </p>
                )}
                <div className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendChat(e);
                      }
                    }}
                    placeholder={
                      isOnline
                        ? 'Escribe o habla con tu tutor...'
                        : 'Pregunta al tutor local (sin internet)...'
                    }
                    className="flex-1 resize-none rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#FFFFFF] dark:bg-slate-950 px-3 py-2 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                  />
                  {micSupported && (
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      aria-label={isListeningMic ? 'Detener micrófono' : 'Hablar con el tutor'}
                      aria-pressed={isListeningMic}
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border cursor-pointer transition-colors ${
                        isListeningMic
                          ? 'border-red-500 bg-red-500 text-white hover:bg-red-600'
                          : 'border-[#CBD5E1] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-sky-400'
                      }`}
                    >
                      {isListeningMic ? (
                        <MicOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Mic className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || isSendingChat}
                    aria-label="Enviar mensaje al tutor"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0284C7] text-white cursor-pointer hover:bg-[#0369A1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col p-4">
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Apuntes personales para <span className="font-semibold text-[#0F172A] dark:text-slate-200">{languageName}</span>. Se guardan en este navegador.
              </p>
              <textarea
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onBlur={handleSaveNotes}
                placeholder={`Anota comandos, trucos o fragmentos de ${languageName}...`}
                className="mt-3 flex-1 min-h-[260px] resize-none rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 p-3 font-mono text-xs leading-relaxed text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
              />
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#059669] dark:text-emerald-400">
                  {noteSavedToast ? 'Notas guardadas' : ''}
                </span>
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  className="rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#0369A1]"
                >
                  Guardar notas
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
