import { RankTier } from '../types';

export const QUESTIONS_PER_RANK = 5;

const RANK_DEFINITIONS: Array<{
  name: string;
  group: RankTier['group'];
  description: string;
}> = [
  // 1 - 10: Inicial
  { name: 'Recién Llegado', group: 'Inicial', description: 'Tu primer paso en API STUDIOS.' },
  { name: 'Curioso del Código', group: 'Inicial', description: 'Completaste tus primeras preguntas.' },
  { name: 'Explorador Digital', group: 'Inicial', description: 'Empiezas a leer sintaxis con soltura.' },
  { name: 'Aprendiz de Lógica', group: 'Inicial', description: 'Comprendes variables y decisiones.' },
  { name: 'Constructor Inicial', group: 'Inicial', description: 'Das forma a tus primeros programas.' },
  { name: 'Lector de Algoritmos', group: 'Inicial', description: 'Entiendes cómo fluye un programa.' },
  { name: 'Practicante Constante', group: 'Inicial', description: 'Mantienes un buen ritmo de práctica.' },
  { name: 'Cazador de Errores', group: 'Inicial', description: 'Detectas fallos comunes con rapidez.' },
  { name: 'Novato Destacado', group: 'Inicial', description: 'Superaste la base del aprendizaje.' },
  { name: 'Programador Junior', group: 'Inicial', description: 'Dominas fundamentos esenciales.' },

  // 11 - 20: Técnico (incluye Moderador)
  { name: 'Diseñador de Funciones', group: 'Técnico', description: 'Organizas código en piezas claras.' },
  { name: 'Analista de Datos', group: 'Técnico', description: 'Trabajas bien con listas y objetos.' },
  { name: 'Solucionador Ágil', group: 'Técnico', description: 'Encuentras rutas limpias para cada reto.' },
  { name: 'Artesano de Sintaxis', group: 'Técnico', description: 'Escribes código legible y ordenado.' },
  { name: 'Técnico en Lógica', group: 'Técnico', description: 'Controlas bucles, condiciones y estado.' },
  { name: 'Desarrollador Intermedio', group: 'Técnico', description: 'Resuelves problemas de varios pasos.' },
  { name: 'Depurador Preciso', group: 'Técnico', description: 'Identificas causas raíz con calma.' },
  { name: 'Colaborador Activo', group: 'Técnico', description: 'Aportas criterio claro y constante.' },
  { name: 'Guía del Estudio', group: 'Técnico', description: 'Referencia sólida entre los estudiantes.' },
  { name: 'Moderador', group: 'Comunidad', description: 'Rango especial por constancia y dominio.' },

  // 21 - 30: Avanzado
  { name: 'Supervisor Técnico', group: 'Comunidad', description: 'Velas por código limpio y buenas prácticas.' },
  { name: 'Mentor Junior', group: 'Comunidad', description: 'Ya puedes explicar conceptos complejos.' },
  { name: 'Especialista de Flujo', group: 'Avanzado', description: 'Manejas asincronía y eventos con precisión.' },
  { name: 'Ingeniero de Módulos', group: 'Avanzado', description: 'Estructuras proyectos escalables.' },
  { name: 'Optimizador', group: 'Avanzado', description: 'Mejoras rendimiento sin complicar el código.' },
  { name: 'Programador Senior', group: 'Avanzado', description: 'Criterio firme en múltiples escenarios.' },
  { name: 'Estratega de Código', group: 'Avanzado', description: 'Planificas antes de escribir cada línea.' },
  { name: 'Auditor de Calidad', group: 'Avanzado', description: 'Cuidas legibilidad, pruebas y bordes.' },
  { name: 'Arquitecto de Datos', group: 'Avanzado', description: 'Modelas información con claridad total.' },
  { name: 'Líder de Práctica', group: 'Avanzado', description: 'Superaste más de la mitad del camino.' },

  // 31 - 40: Élite
  { name: 'Ingeniero Principal', group: 'Élite', description: 'Soluciones robustas bajo presión.' },
  { name: 'Maestro de Algoritmos', group: 'Élite', description: 'Eficiencia y lógica en su punto más alto.' },
  { name: 'Arquitecto de Sistemas', group: 'Élite', description: 'Conectas capas y servicios con orden.' },
  { name: 'Mentor Senior', group: 'Élite', description: 'Tu criterio guía proyectos completos.' },
  { name: 'Especialista Políglota', group: 'Élite', description: 'Transitas fácil entre lenguajes distintos.' },
  { name: 'Innovador Técnico', group: 'Élite', description: 'Diseñas soluciones originales y simples.' },
  { name: 'Director de Ingeniería', group: 'Élite', description: 'Visión integral de producto y código.' },
  { name: 'Maestro de Compilación', group: 'Élite', description: 'Comprendes lo que ocurre bajo el capó.' },
  { name: 'Erudito del Software', group: 'Élite', description: 'Conocimiento profundo y bien probado.' },
  { name: 'Comandante de API', group: 'Élite', description: 'Dominas integración y diseño de extremo a extremo.' },

  // 41 - 50: Legendario
  { name: 'Guardián del Código', group: 'Legendario', description: 'Excelencia sostenida en cada examen.' },
  { name: 'Arquitecto Maestro', group: 'Legendario', description: 'Construyes bases que perduran años.' },
  { name: 'Sabio Algorítmico', group: 'Legendario', description: 'Resuelves lo complejo con sencillez.' },
  { name: 'Gran Mentor', group: 'Legendario', description: 'Ejemplo de disciplina dentro del estudio.' },
  { name: 'Virtuoso Digital', group: 'Legendario', description: 'Fluidez absoluta en lógica y sintaxis.' },
  { name: 'Pionero de API STUDIOS', group: 'Legendario', description: 'Entre los niveles más altos de la academia.' },
  { name: 'Maestro Supremo', group: 'Legendario', description: 'Dominas casi toda la escalera de rangos.' },
  { name: 'Gran Arquitecto', group: 'Legendario', description: 'A solo dos pasos de la cima.' },
  { name: 'Oráculo del Código', group: 'Legendario', description: 'Rango penúltimo reservado a expertos.' },
  { name: 'Leyenda Suprema', group: 'Legendario', description: 'Alcanzaste el rango máximo 50 de 50.' },
];

export const ALL_RANKS: RankTier[] = RANK_DEFINITIONS.map((def, index) => ({
  level: index + 1,
  name: def.name,
  group: def.group,
  minQuestions: index * QUESTIONS_PER_RANK,
  description: def.description,
}));

export function getRankByQuestions(totalQuestionsAnswered: number): RankTier {
  const index = Math.min(
    ALL_RANKS.length - 1,
    Math.max(0, Math.floor(totalQuestionsAnswered / QUESTIONS_PER_RANK)),
  );
  return ALL_RANKS[index];
}

export function getRankProgress(totalQuestionsAnswered: number): {
  currentRank: RankTier;
  nextRank: RankTier | null;
  questionsIntoCurrent: number;
  questionsNeededForNext: number;
  progressPercent: number;
} {
  const currentRank = getRankByQuestions(totalQuestionsAnswered);
  const isMax = currentRank.level >= ALL_RANKS.length;
  const nextRank = isMax ? null : ALL_RANKS[currentRank.level];
  const questionsIntoCurrent = isMax
    ? QUESTIONS_PER_RANK
    : totalQuestionsAnswered - currentRank.minQuestions;
  const progressPercent = isMax
    ? 100
    : Math.min(100, Math.round((questionsIntoCurrent / QUESTIONS_PER_RANK) * 100));

  return {
    currentRank,
    nextRank,
    questionsIntoCurrent,
    questionsNeededForNext: isMax ? 0 : QUESTIONS_PER_RANK - questionsIntoCurrent,
    progressPercent,
  };
}
