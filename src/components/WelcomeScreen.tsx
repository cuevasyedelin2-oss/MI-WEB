import React, { useState } from 'react';
import { ArrowRight, Code2, Snowflake } from 'lucide-react';
import { SnowOverlay } from './SnowOverlay';
import { PWAInstallButton } from './PWAInstallButton';

interface WelcomeScreenProps {
  onRegister: (name: string, email: string) => void;
}

const LOGO_MARK = '/src/assets/images/api_studio_logo_mark_1798165359518.jpg';
const BRAND_BANNER = '/src/assets/images/api_studio_brand_banner_1798165361718.jpg';

const HIGHLIGHTS = [
  {
    index: '01',
    title: 'Entrevista inicial con IA',
    detail: 'Cuatro preguntas breves para detectar tu nivel y recomendarte por dónde empezar.',
  },
  {
    index: '02',
    title: 'Más de 50 lenguajes',
    detail: 'Desde Python y JavaScript hasta Rust, Swift, SQL, COBOL, Solidity y Assembly.',
  },
  {
    index: '03',
    title: 'Tutor paso a paso',
    detail: 'Lecciones guiadas con código comentado, retos prácticos y resolución de dudas al instante.',
  },
  {
    index: '04',
    title: 'Exámenes y 50 rangos',
    detail: 'Cada 5 preguntas respondidas desbloqueas un nuevo rango visible en tu perfil.',
  },
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onRegister }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError('Escribe tu nombre o apodo (mínimo 2 caracteres) para crear tu perfil.');
      return;
    }
    setError('');
    onRegister(trimmed, email.trim());
  };

  return (
    <div className="min-h-screen bg-[#0B1220] bg-[radial-gradient(ellipse_at_top,_#13294E_0%,_#0B1220_55%,_#070D18_100%)] text-[#F1F5F9] flex flex-col">
      <SnowOverlay />
      {/* Midnight top bar */}
      <header className="border-b border-[#1E293B] bg-[#0F172A]/95 backdrop-blur-sm">
        <div aria-hidden="true" className="holiday-garland h-[3px] w-full" />
        <div
          aria-hidden="true"
          className="pointer-events-none relative flex h-0 w-full items-start justify-around overflow-visible px-2"
        >
          {Array.from({ length: 18 }, (_, i) => {
            const colors = ['#ef4444', '#f59e0b', '#10b981', '#38bdf8'];
            const color = colors[i % colors.length];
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
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <img
              src={LOGO_MARK}
              alt="Logo de API STUDIOS"
              className="h-9 w-9 rounded-lg border border-[#334155] bg-[#0B1220] object-cover shrink-0"
            />
            <span className="font-display text-lg font-bold tracking-tight text-white">
              API <span className="text-sky-400">STUDIOS</span>
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-slate-400 whitespace-nowrap shrink-0 hidden sm:inline">
              Aprende · Practica · Crea
            </span>
            <PWAInstallButton variant="compact" />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {/* Two-column balanced hero split */}
        <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Left column: Welcome headline + registration form */}
          <div className="flex flex-col justify-between rounded-xl border border-[#1E293B] bg-[#0F172A] p-7 sm:p-10 lg:col-span-5">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400">
                <Snowflake className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>Bienvenido a API STUDIOS · Edición Navidad</span>
              </p>
              <h1
                className="font-display mt-3 text-[clamp(2rem,3.4vw,2.75rem)] font-bold leading-[1.1] tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                Aprende a programar paso a paso con tu propio tutor de IA
              </h1>
              <p className="mt-4 text-[15px] leading-relaxed text-slate-300">
                Crea tu perfil para responder unas preguntas iniciales, elegir entre más de 50
                lenguajes, superar exámenes y escalar los 50 rangos de la academia.
              </p>

              <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-sm font-medium text-slate-200"
                  >
                    Tu nombre o usuario
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Ejemplo: YKHER"
                    maxLength={32}
                    autoComplete="name"
                    className="mt-1.5 w-full rounded-lg border border-[#334155] bg-[#0B1220] px-3.5 py-2.5 text-[15px] text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-email"
                    className="block text-sm font-medium text-slate-200"
                  >
                    Correo electrónico <span className="font-normal text-slate-500">(opcional)</span>
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    maxLength={80}
                    autoComplete="email"
                    className="mt-1.5 w-full rounded-lg border border-[#334155] bg-[#0B1220] px-3.5 py-2.5 text-[15px] text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-sm font-medium text-red-400">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="mt-2 flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer hover:bg-[#0EA5E9] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A]"
                >
                  <span>Crear perfil y comenzar</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              <div className="mt-3.5 flex flex-col">
                <PWAInstallButton variant="chrome" />
              </div>
            </div>

            <p className="mt-6 border-t border-[#1E293B] pt-4 text-xs leading-relaxed text-slate-400">
              Tu progreso de programación se guarda en este navegador y funciona incluso sin
              internet. Al conectarte puedes sincronizar tu rango con Google en el Ranking Global.
            </p>
          </div>

          {/* Right column: Sleek modern API STUDIO emblem showcase */}
          <div className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#1E293B] bg-[#0B1220] lg:col-span-7 min-h-[320px]">
            <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden">
              {!imgFailed ? (
                <img
                  src={BRAND_BANNER}
                  alt="Emblema geométrico moderno de API STUDIOS"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover object-center"
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-10 text-center">
                  <Code2 className="h-12 w-12 text-sky-400" aria-hidden="true" />
                </div>
              )}

              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/80 to-transparent px-7 pb-7 pt-16 sm:px-9 sm:pb-8">
                <p className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  API <span className="text-sky-400">STUDIOS</span>
                </p>
                <p className="mt-1.5 text-sm text-slate-300">
                  Aprende · Practica · Crea — 54 lenguajes y 50 rangos guiados por IA
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Full-width 4-column feature strip below the hero split */}
        <section className="mt-10 grid grid-cols-1 gap-6 border-t border-[#1E293B] pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((item) => (
            <div key={item.index} className="space-y-1.5">
              <p className="font-mono text-xs font-medium text-sky-400 tabular-nums">
                {item.index}.
              </p>
              <h2 className="font-display text-base font-semibold text-white">{item.title}</h2>
              <p className="text-sm leading-relaxed text-slate-400">{item.detail}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-[#1E293B] bg-[#0F172A] py-5">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-4 text-xs text-slate-400 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <img
              src={LOGO_MARK}
              alt=""
              className="h-6 w-6 rounded-md bg-[#0B1220] object-cover"
            />
            <span className="font-medium text-slate-200">API STUDIOS</span>
          </div>
          <span>Práctica guiada con IA</span>
        </div>
      </footer>
    </div>
  );
};
