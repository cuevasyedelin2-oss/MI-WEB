import {
  DifficultyLevel,
  ExamData,
  ExamQuestion,
  LessonContent,
  OnboardingAnswer,
  OnboardingRecommendation,
} from '../types';
import { findLanguageById } from './languages';

interface SyntaxProfile {
  comment: string;
  print: (expr: string) => string;
  varDecl: (name: string, value: string, kind: 'str' | 'num' | 'bool') => string;
  varReassign: (name: string, value: string) => string;
  ifBlock: (cond: string, bodyTrue: string, bodyFalse: string) => string;
  forLoop: (varName: string, limit: number, body: string) => string;
  funcDecl: (name: string, param: string, expr: string, callArg: string) => string;
  listDecl: (name: string, items: string[]) => string;
  listLoop: (listName: string, itemName: string, body: string) => string;
  classOrStruct: string;
  fileExt: string;
  runTip: string;
  commonMistake: string;
  keywordIf: string;
  keywordFunc: string;
  keywordLoop: string;
  sampleGreeting: string;
}

const PROFILES: Record<string, SyntaxProfile> = {
  python: {
    comment: '#',
    print: (e) => `print(${e})`,
    varDecl: (n, v) => `${n} = ${v}`,
    varReassign: (n, v) => `${n} = ${v}`,
    ifBlock: (c, t, f) => `if ${c}:\n    ${t}\nelse:\n    ${f}`,
    forLoop: (v, limit, body) => `for ${v} in range(${limit}):\n    ${body}`,
    funcDecl: (n, p, expr, arg) =>
      `def ${n}(${p}):\n    return ${expr}\n\nresultado = ${n}(${arg})\nprint(resultado)`,
    listDecl: (n, items) => `${n} = [${items.join(', ')}]`,
    listLoop: (list, item, body) => `for ${item} in ${list}:\n    ${body}`,
    classOrStruct:
      'class Estudiante:\n    def __init__(self, nombre, puntos):\n        self.nombre = nombre\n        self.puntos = puntos\n\n    def sumar(self, extra):\n        self.puntos += extra\n        return self.puntos\n\nalumno = Estudiante("Ana", 10)\nprint(alumno.sumar(5))',
    fileExt: '.py',
    runTip: 'Python usa sangría (4 espacios) para definir bloques de código en lugar de llaves.',
    commonMistake: 'Olvidar los dos puntos (:) al final de if, for o def, o mezclar tabulaciones y espacios.',
    keywordIf: 'if / elif / else',
    keywordFunc: 'def',
    keywordLoop: 'for / while',
    sampleGreeting: 'def saludar(nombre):\n    return f"Hola, {nombre}"',
  },
  javascript: {
    comment: '//',
    print: (e) => `console.log(${e});`,
    varDecl: (n, v, k) => `${k === 'num' ? 'let' : 'const'} ${n} = ${v};`,
    varReassign: (n, v) => `${n} = ${v};`,
    ifBlock: (c, t, f) => `if (${c}) {\n  ${t}\n} else {\n  ${f}\n}`,
    forLoop: (v, limit, body) => `for (let ${v} = 0; ${v} < ${limit}; ${v}++) {\n  ${body}\n}`,
    funcDecl: (n, p, expr, arg) =>
      `function ${n}(${p}) {\n  return ${expr};\n}\n\nconst resultado = ${n}(${arg});\nconsole.log(resultado);`,
    listDecl: (n, items) => `const ${n} = [${items.join(', ')}];`,
    listLoop: (list, item, body) => `for (const ${item} of ${list}) {\n  ${body}\n}`,
    classOrStruct:
      'class Estudiante {\n  constructor(nombre, puntos) {\n    this.nombre = nombre;\n    this.puntos = puntos;\n  }\n  sumar(extra) {\n    this.puntos += extra;\n    return this.puntos;\n  }\n}\n\nconst alumno = new Estudiante("Ana", 10);\nconsole.log(alumno.sumar(5));',
    fileExt: '.js',
    runTip: 'Usa const por defecto y let solo cuando el valor vaya a cambiar.',
    commonMistake: 'Usar = (asignación) en lugar de === (comparación estricta) dentro de un if.',
    keywordIf: 'if / else if / else',
    keywordFunc: 'function / =>',
    keywordLoop: 'for / while / for...of',
    sampleGreeting: 'const saludar = (nombre) => `Hola, ${nombre}`;',
  },
  typescript: {
    comment: '//',
    print: (e) => `console.log(${e});`,
    varDecl: (n, v, k) => {
      const t = k === 'num' ? 'number' : k === 'bool' ? 'boolean' : 'string';
      return `${k === 'num' ? 'let' : 'const'} ${n}: ${t} = ${v};`;
    },
    varReassign: (n, v) => `${n} = ${v};`,
    ifBlock: (c, t, f) => `if (${c}) {\n  ${t}\n} else {\n  ${f}\n}`,
    forLoop: (v, limit, body) =>
      `for (let ${v}: number = 0; ${v} < ${limit}; ${v}++) {\n  ${body}\n}`,
    funcDecl: (n, p, expr, arg) =>
      `function ${n}(${p}: number): number {\n  return ${expr};\n}\n\nconst resultado: number = ${n}(${arg});\nconsole.log(resultado);`,
    listDecl: (n, items) => `const ${n}: string[] = [${items.join(', ')}];`,
    listLoop: (list, item, body) => `for (const ${item} of ${list}) {\n  ${body}\n}`,
    classOrStruct:
      'interface Estudiante {\n  nombre: string;\n  puntos: number;\n}\n\nfunction sumarPuntos(est: Estudiante, extra: number): Estudiante {\n  return { ...est, puntos: est.puntos + extra };\n}\n\nconst alumno: Estudiante = { nombre: "Ana", puntos: 10 };\nconsole.log(sumarPuntos(alumno, 5));',
    fileExt: '.ts',
    runTip: 'Tipar parámetros y retornos detecta errores antes de ejecutar tu programa.',
    commonMistake: 'Abusar de any, lo que desactiva la protección de tipos de TypeScript.',
    keywordIf: 'if / else',
    keywordFunc: 'function con tipos',
    keywordLoop: 'for / for...of',
    sampleGreeting: 'function saludar(nombre: string): string {\n  return `Hola, ${nombre}`;\n}',
  },
  lua: {
    comment: '--',
    print: (e) => `print(${e})`,
    varDecl: (n, v) => `local ${n} = ${v}`,
    varReassign: (n, v) => `${n} = ${v}`,
    ifBlock: (c, t, f) => `if ${c} then\n  ${t}\nelse\n  ${f}\nend`,
    forLoop: (v, limit, body) => `for ${v} = 1, ${limit} do\n  ${body}\nend`,
    funcDecl: (n, p, expr, arg) =>
      `local function ${n}(${p})\n  return ${expr}\nend\n\nlocal resultado = ${n}(${arg})\nprint(resultado)`,
    listDecl: (n, items) => `local ${n} = {${items.join(', ')}}`,
    listLoop: (list, item, body) => `for _, ${item} in ipairs(${list}) do\n  ${body}\nend`,
    classOrStruct:
      'local Jugador = {}\nJugador.__index = Jugador\n\nfunction Jugador.new(nombre, puntos)\n  return setmetatable({ nombre = nombre, puntos = puntos }, Jugador)\nend\n\nfunction Jugador:sumar(extra)\n  self.puntos += extra\n  return self.puntos\nend\n\nlocal p = Jugador.new("Ana", 10)\nprint(p:sumar(5))',
    fileExt: '.luau',
    runTip: 'En Lua/Luau los índices de las tablas empiezan en 1 y siempre declara variables con local.',
    commonMistake: 'Olvidar la palabra clave end para cerrar un if, for o function.',
    keywordIf: 'if ... then ... else ... end',
    keywordFunc: 'local function',
    keywordLoop: 'for / while / ipairs',
    sampleGreeting: 'local function saludar(nombre)\n  return "Hola, " .. nombre\nend',
  },
  java: {
    comment: '//',
    print: (e) => `System.out.println(${e});`,
    varDecl: (n, v, k) => {
      const t = k === 'num' ? 'int' : k === 'bool' ? 'boolean' : 'String';
      return `${t} ${n} = ${v};`;
    },
    varReassign: (n, v) => `${n} = ${v};`,
    ifBlock: (c, t, f) => `if (${c}) {\n  ${t}\n} else {\n  ${f}\n}`,
    forLoop: (v, limit, body) => `for (int ${v} = 0; ${v} < ${limit}; ${v}++) {\n  ${body}\n}`,
    funcDecl: (n, p, expr, arg) =>
      `static int ${n}(int ${p}) {\n  return ${expr};\n}\n\npublic static void main(String[] args) {\n  System.out.println(${n}(${arg}));\n}`,
    listDecl: (n, items) => `String[] ${n} = {${items.join(', ')}};`,
    listLoop: (list, item, body) => `for (String ${item} : ${list}) {\n  ${body}\n}`,
    classOrStruct:
      'class Estudiante {\n  String nombre;\n  int puntos;\n  Estudiante(String nombre, int puntos) {\n    this.nombre = nombre;\n    this.puntos = puntos;\n  }\n  int sumar(int extra) {\n    this.puntos += extra;\n    return this.puntos;\n  }\n}',
    fileExt: '.java',
    runTip: 'Todo el código en Java vive dentro de una clase y termina cada sentencia con punto y coma (;).',
    commonMistake: 'Comparar Strings con == en vez de usar .equals().',
    keywordIf: 'if / else if / else',
    keywordFunc: 'métodos con tipo de retorno',
    keywordLoop: 'for / while / foreach',
    sampleGreeting: 'static String saludar(String nombre) {\n  return "Hola, " + nombre;\n}',
  },
  csharp: {
    comment: '//',
    print: (e) => `Console.WriteLine(${e});`,
    varDecl: (n, v, k) => {
      const t = k === 'num' ? 'int' : k === 'bool' ? 'bool' : 'string';
      return `${t} ${n} = ${v};`;
    },
    varReassign: (n, v) => `${n} = ${v};`,
    ifBlock: (c, t, f) => `if (${c}) {\n  ${t}\n} else {\n  ${f}\n}`,
    forLoop: (v, limit, body) => `for (int ${v} = 0; ${v} < ${limit}; ${v}++) {\n  ${body}\n}`,
    funcDecl: (n, p, expr, arg) =>
      `static int ${n}(int ${p}) {\n  return ${expr};\n}\n\nConsole.WriteLine(${n}(${arg}));`,
    listDecl: (n, items) => `string[] ${n} = { ${items.join(', ')} };`,
    listLoop: (list, item, body) => `foreach (var ${item} in ${list}) {\n  ${body}\n}`,
    classOrStruct:
      'class Estudiante {\n  public string Nombre { get; set; }\n  public int Puntos { get; set; }\n  public int Sumar(int extra) {\n    Puntos += extra;\n    return Puntos;\n  }\n}',
    fileExt: '.cs',
    runTip: 'C# combina tipado fuerte con sintaxis clara; es el estándar en .NET y Unity.',
    commonMistake: 'Olvidar mayúsculas/minúsculas correctas en métodos como Console.WriteLine.',
    keywordIf: 'if / else',
    keywordFunc: 'métodos tipados',
    keywordLoop: 'for / foreach / while',
    sampleGreeting: 'string Saludar(string nombre) => $"Hola, {nombre}";',
  },
  go: {
    comment: '//',
    print: (e) => `fmt.Println(${e})`,
    varDecl: (n, v) => `${n} := ${v}`,
    varReassign: (n, v) => `${n} = ${v}`,
    ifBlock: (c, t, f) => `if ${c} {\n  ${t}\n} else {\n  ${f}\n}`,
    forLoop: (v, limit, body) => `for ${v} := 0; ${v} < ${limit}; ${v}++ {\n  ${body}\n}`,
    funcDecl: (n, p, expr, arg) =>
      `func ${n}(${p} int) int {\n  return ${expr}\n}\n\nfunc main() {\n  fmt.Println(${n}(${arg}))\n}`,
    listDecl: (n, items) => `${n} := []string{${items.join(', ')}}`,
    listLoop: (list, item, body) => `for _, ${item} := range ${list} {\n  ${body}\n}`,
    classOrStruct:
      'type Estudiante struct {\n  Nombre string\n  Puntos int\n}\n\nfunc (e *Estudiante) Sumar(extra int) int {\n  e.Puntos += extra\n  return e.Puntos\n}',
    fileExt: '.go',
    runTip: 'Go solo tiene un ciclo (for) que sirve para todo: contadores, while y range.',
    commonMistake: 'Declarar una variable o importar un paquete sin usarlo; el compilador de Go lo impide.',
    keywordIf: 'if / else',
    keywordFunc: 'func',
    keywordLoop: 'for / range',
    sampleGreeting: 'func saludar(nombre string) string {\n  return "Hola, " + nombre\n}',
  },
  rust: {
    comment: '//',
    print: (e) => `println!("{}", ${e});`,
    varDecl: (n, v, k) => `${k === 'num' ? 'let mut' : 'let'} ${n} = ${v};`,
    varReassign: (n, v) => `${n} = ${v};`,
    ifBlock: (c, t, f) => `if ${c} {\n  ${t}\n} else {\n  ${f}\n}`,
    forLoop: (v, limit, body) => `for ${v} in 0..${limit} {\n  ${body}\n}`,
    funcDecl: (n, p, expr, arg) =>
      `fn ${n}(${p}: i32) -> i32 {\n  ${expr}\n}\n\nfn main() {\n  println!("{}", ${n}(${arg}));\n}`,
    listDecl: (n, items) => `let ${n} = vec![${items.join(', ')}];`,
    listLoop: (list, item, body) => `for ${item} in &${list} {\n  ${body}\n}`,
    classOrStruct:
      'struct Estudiante {\n  nombre: String,\n  puntos: i32,\n}\n\nimpl Estudiante {\n  fn sumar(&mut self, extra: i32) -> i32 {\n    self.puntos += extra;\n    self.puntos\n  }\n}',
    fileExt: '.rs',
    runTip: 'Las variables en Rust son inmutables por defecto; agrega mut cuando necesites cambiarlas.',
    commonMistake: 'Poner punto y coma al final de la última expresión de una función cuando quieres devolverla.',
    keywordIf: 'if / else / match',
    keywordFunc: 'fn',
    keywordLoop: 'for / loop / while',
    sampleGreeting: 'fn saludar(nombre: &str) -> String {\n  format!("Hola, {}", nombre)\n}',
  },
  cpp: {
    comment: '//',
    print: (e) => `std::cout << ${e} << std::endl;`,
    varDecl: (n, v, k) => {
      const t = k === 'num' ? 'int' : k === 'bool' ? 'bool' : 'std::string';
      return `${t} ${n} = ${v};`;
    },
    varReassign: (n, v) => `${n} = ${v};`,
    ifBlock: (c, t, f) => `if (${c}) {\n  ${t}\n} else {\n  ${f}\n}`,
    forLoop: (v, limit, body) => `for (int ${v} = 0; ${v} < ${limit}; ${v}++) {\n  ${body}\n}`,
    funcDecl: (n, p, expr, arg) =>
      `int ${n}(int ${p}) {\n  return ${expr};\n}\n\nint main() {\n  std::cout << ${n}(${arg}) << std::endl;\n  return 0;\n}`,
    listDecl: (n, items) => `std::vector<std::string> ${n} = {${items.join(', ')}};`,
    listLoop: (list, item, body) => `for (const auto& ${item} : ${list}) {\n  ${body}\n}`,
    classOrStruct:
      'struct Estudiante {\n  std::string nombre;\n  int puntos;\n  int sumar(int extra) {\n    puntos += extra;\n    return puntos;\n  }\n};',
    fileExt: '.cpp',
    runTip: 'Incluye <iostream> para std::cout y <vector> para listas dinámicas seguras.',
    commonMistake: 'Olvidar inicializar variables numéricas antes de leerlas o sumarlas.',
    keywordIf: 'if / else',
    keywordFunc: 'funciones tipadas',
    keywordLoop: 'for / while',
    sampleGreeting: 'std::string saludar(const std::string& nombre) { return "Hola, " + nombre; }',
  },
  c: {
    comment: '//',
    print: (e) => {
      const isText =
        e.startsWith('"') ||
        e === 'nombre' ||
        e === 'lang' ||
        e === 'item' ||
        e === 'elemento';
      return `printf("${isText ? '%s' : '%d'}\\n", ${e});`;
    },
    varDecl: (n, v, k) => {
      const t = k === 'num' ? 'int' : k === 'bool' ? 'int' : 'const char*';
      const val = k === 'bool' ? (v === 'true' ? '1' : '0') : v;
      return `${t} ${n} = ${val};`;
    },
    varReassign: (n, v) => `${n} = ${v};`,
    ifBlock: (c, t, f) => `if (${c}) {\n  ${t}\n} else {\n  ${f}\n}`,
    forLoop: (v, limit, body) => `for (int ${v} = 0; ${v} < ${limit}; ${v}++) {\n  ${body}\n}`,
    funcDecl: (n, p, expr, arg) =>
      `int ${n}(int ${p}) {\n  return ${expr};\n}\n\nint main(void) {\n  printf("%d\\n", ${n}(${arg}));\n  return 0;\n}`,
    listDecl: (n, items) => `const char* ${n}[] = {${items.join(', ')}};`,
    listLoop: (list, _item, _body) =>
      `for (int i = 0; i < 3; i++) {\n  printf("%s\\n", ${list}[i]);\n}`,
    classOrStruct:
      'typedef struct {\n  const char* nombre;\n  int puntos;\n} Estudiante;\n\nint sumar(Estudiante* e, int extra) {\n  e->puntos += extra;\n  return e->puntos;\n}',
    fileExt: '.c',
    runTip: 'En C controlas exactamente los tipos y la memoria; usa %d para enteros y %s para texto en printf.',
    commonMistake: 'Acceder fuera de los límites de un arreglo o usar un especificador incorrecto en printf.',
    keywordIf: 'if / else',
    keywordFunc: 'funciones tipadas',
    keywordLoop: 'for / while',
    sampleGreeting: 'void saludar(const char* nombre) { printf("Hola, %s\\n", nombre); }',
  },
  sql: {
    comment: '--',
    print: (e) => `SELECT ${e};`,
    varDecl: (n, v) => `-- Campo ${n} con valor ejemplo ${v}\nSELECT ${v} AS ${n};`,
    varReassign: (n, v) => `UPDATE estudiantes SET ${n} = ${v} WHERE id = 1;`,
    ifBlock: (c, t, f) => {
      const clean = (s: string) =>
        s
          .replace(/^SELECT\s+/i, '')
          .replace(/;$/, '')
          .replace(/^["']|["']$/g, '');
      return `SELECT CASE WHEN ${c} THEN '${clean(t)}' ELSE '${clean(f)}' END AS estado;`;
    },
    forLoop: (_v, limit, _body) =>
      `SELECT nombre, puntos\nFROM estudiantes\nORDER BY puntos DESC\nLIMIT ${limit};`,
    funcDecl: (_n, _p, _expr, _arg) =>
      `SELECT nombre, puntos + 5 AS puntos_actualizados\nFROM estudiantes\nWHERE activo = true;`,
    listDecl: (n, items) =>
      `INSERT INTO ${n} (nombre) VALUES\n  (${items[0]}),\n  (${items[1]}),\n  (${items[2]});`,
    listLoop: (list, _item, _body) =>
      `SELECT * FROM ${list}\nWHERE nombre IS NOT NULL\nORDER BY nombre ASC;`,
    classOrStruct:
      'CREATE TABLE estudiantes (\n  id INTEGER PRIMARY KEY,\n  nombre TEXT NOT NULL,\n  puntos INTEGER DEFAULT 0\n);\n\nINSERT INTO estudiantes (id, nombre, puntos) VALUES (1, "Ana", 15);\nSELECT * FROM estudiantes;',
    fileExt: '.sql',
    runTip: 'SQL es declarativo: describes qué datos quieres obtener, no cómo recorrer fila por fila.',
    commonMistake: 'Ejecutar UPDATE o DELETE sin cláusula WHERE, lo cual modifica toda la tabla.',
    keywordIf: 'WHERE / CASE WHEN',
    keywordFunc: 'COUNT / SUM / AVG',
    keywordLoop: 'SELECT con filtros y JOIN',
    sampleGreeting: "SELECT 'Hola, mundo' AS saludo;",
  },
  'html-css': {
    comment: '<!--',
    print: (e) => `<p>${e}</p>`,
    varDecl: (n, v) => `<!-- ${n} -->\n<span class="${n}">${v}</span>`,
    varReassign: (n, v) => `.${n} { color: #38bdf8; content: ${v}; }`,
    ifBlock: (_c, t, f) =>
      `<section class="tarjeta">\n  <h2>${t}</h2>\n  <p>${f}</p>\n</section>`,
    forLoop: (_v, _limit, body) => `<ul class="lista">\n  <li>${body} 1</li>\n  <li>${body} 2</li>\n  <li>${body} 3</li>\n</ul>`,
    funcDecl: (n, _p, _expr, arg) =>
      `.${n} {\n  display: flex;\n  gap: 12px;\n  padding: 16px;\n  border-radius: 12px;\n  background: #0f172a;\n  color: #f1f5f9;\n}\n/* Uso: <div class="${n}">${arg}</div> */`,
    listDecl: (n, items) =>
      `<nav aria-label="${n}">\n${items.map((it) => `  <a href="#${it.replace(/"/g, '').toLowerCase()}">${it.replace(/"/g, '')}</a>`).join('\n')}\n</nav>`,
    listLoop: (list, _item, _body) =>
      `.${list} {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));\n  gap: 16px;\n}`,
    classOrStruct:
      '<article class="perfil">\n  <h1>Ana</h1>\n  <p>Estudiante de desarrollo web</p>\n  <button type="button">Seguir aprendiendo</button>\n</article>\n\n<style>\n  .perfil { background: #0f172a; color: #fff; padding: 24px; border-radius: 14px; }\n</style>',
    fileExt: '.html',
    runTip: 'Usa etiquetas semánticas (header, main, nav, article, button) antes de estilizar con CSS.',
    commonMistake: 'Usar div para todo y olvidar cerrar etiquetas o añadir atributos alt en imágenes.',
    keywordIf: 'media queries / selectores',
    keywordFunc: 'clases CSS y variables',
    keywordLoop: 'Flexbox y CSS Grid',
    sampleGreeting: '<h1>Hola, mundo</h1>',
  },
};

function getSyntaxProfile(languageId: string): SyntaxProfile {
  const id = languageId.toLowerCase();
  if (PROFILES[id]) return PROFILES[id];
  if (id === 'luau' || id === 'roblox') return PROFILES.lua;
  if (id === 'html' || id === 'css') return PROFILES['html-css'];
  if (id === 'postgres' || id === 'mysql' || id === 'sqlite') return PROFILES.sql;
  if (id === 'kotlin' || id === 'swift' || id === 'dart' || id === 'scala') return PROFILES.typescript;
  if (id === 'ruby' || id === 'elixir' || id === 'r' || id === 'julia') return PROFILES.python;
  return PROFILES.javascript;
}

export function buildOfflineRecommendation(
  userName: string,
  answers: OnboardingAnswer[],
): OnboardingRecommendation {
  const joined = answers.map((a) => `${a.question} ${a.answer}`.toLowerCase()).join(' ');

  let experienceLevel = 'Principiante';
  if (joined.includes('avanzado')) experienceLevel = 'Avanzado';
  else if (joined.includes('intermedio') || joined.includes('básico')) {
    experienceLevel = joined.includes('intermedio') ? 'Intermedio' : 'Principiante';
  }

  let recommendedIds = ['python', 'javascript', 'html-css', 'sql'];
  let firstGoal = 'Completar tus primeras 3 lecciones sin internet y aprobar tu primer examen de 5 preguntas.';

  if (joined.includes('web') || joined.includes('páginas')) {
    recommendedIds = ['html-css', 'javascript', 'typescript', 'sql'];
    firstGoal = 'Construir tu primera estructura web y dominar variables, condiciones y funciones en JavaScript.';
  } else if (joined.includes('móvil') || joined.includes('movil')) {
    recommendedIds = ['typescript', 'javascript', 'csharp', 'java'];
    firstGoal = 'Entender la lógica de componentes, listas y estado antes de crear tu primera app móvil.';
  } else if (joined.includes('inteligencia artificial') || joined.includes('datos')) {
    recommendedIds = ['python', 'sql', 'javascript', 'rust'];
    firstGoal = 'Dominar variables, listas, funciones y consultas básicas para analizar datos con Python y SQL.';
  } else if (joined.includes('videojuego') || joined.includes('juego')) {
    recommendedIds = ['lua', 'csharp', 'cpp', 'python'];
    firstGoal = 'Crear la lógica de puntuación y niveles usando condicionales, bucles y funciones.';
  } else if (joined.includes('ciberseguridad') || joined.includes('servidor') || joined.includes('automatización')) {
    recommendedIds = ['python', 'go', 'rust', 'sql'];
    firstGoal = 'Automatizar tareas simples y comprender estructuras de datos y lógica de control.';
  }

  const reasons = recommendedIds
    .map((id) => {
      const lang = findLanguageById(id);
      if (!lang) return null;
      return {
        id: lang.id,
        language: lang.name,
        reason: `${lang.description} Ideal para empezar con ejemplos prácticos offline.`,
      };
    })
    .filter((item): item is { id: string; language: string; reason: string } => Boolean(item));

  return {
    greeting: `¡Hola, ${userName}! Generamos tu ruta de inicio directamente en tu dispositivo (modo sin internet).`,
    experienceLevel,
    recommendedIds: reasons.map((r) => r.id),
    reasons,
    firstGoal,
  };
}

interface ModuleBlueprint {
  key: string;
  titlePrefix: string;
  objective: (lang: string) => string;
  build: (lang: string, p: SyntaxProfile, level: DifficultyLevel) => LessonContent;
}

const MODULES: ModuleBlueprint[] = [
  {
    key: 'variables',
    titlePrefix: 'Variables y tipos de datos',
    objective: (lang) =>
      `Guardar información en memoria y mostrar resultados claros en ${lang}.`,
    build: (lang, p, level) => ({
      title: `Variables y tipos de datos en ${lang}`,
      objective: `Aprender a guardar texto, números y valores lógicos en ${lang} (${level}).`,
      estimatedMinutes: 8,
      steps: [
        {
          heading: '¿Qué es una variable?',
          explanation: `Una variable es una etiqueta con nombre que guarda un dato para reutilizarlo más adelante. En ${lang} puedes combinar texto (cadenas), números y valores booleanos (verdadero/falso).`,
          code: [
            p.varDecl('nombre', '"Ana"', 'str'),
            p.varDecl('puntos', '10', 'num'),
            p.varDecl('activo', 'true', 'bool'),
          ].join('\n'),
          tip: p.runTip,
        },
        {
          heading: 'Actualizar y mostrar información',
          explanation:
            'Cuando un valor cambia durante el programa (por ejemplo, una puntuación o un contador), puedes reasignar la variable y mostrar el resultado en pantalla.',
          code: [p.varReassign('puntos', '15'), p.print('nombre'), p.print('puntos')].join('\n'),
          tip: `Error común: ${p.commonMistake}`,
        },
      ],
      fullCodeExample: [
        p.varDecl('nombre', '"Ana"', 'str'),
        p.varDecl('puntos', '10', 'num'),
        p.varReassign('puntos', '25'),
        p.print('nombre'),
        p.print('puntos'),
      ].join('\n'),
      challenge: {
        prompt: `Declara dos variables en ${lang}: una con tu lenguaje favorito y otra con la cantidad de lecciones que quieres estudiar hoy, luego muéstralas.`,
        hint: `Usa el mismo patrón de declaración de arriba (${p.fileExt}) y pásalas a la instrucción de salida.`,
        expectedIdea: 'Dos variables bien nombradas y mostradas correctamente.',
      },
      nextTopicSuggestion: `Condicionales y decisiones en ${lang}`,
    }),
  },
  {
    key: 'condicionales',
    titlePrefix: 'Condicionales y toma de decisiones',
    objective: (lang) =>
      `Hacer que tu programa en ${lang} elija qué hacer según una condición.`,
    build: (lang, p, level) => ({
      title: `Condicionales y lógica en ${lang}`,
      objective: `Controlar el flujo de tu programa usando ${p.keywordIf} en ${lang} (${level}).`,
      estimatedMinutes: 9,
      steps: [
        {
          heading: 'Evaluar una condición verdadera o falsa',
          explanation: `Los condicionales comprueban si una comparación se cumple. Si es verdadera ejecutan el primer bloque; de lo contrario, ejecutan la alternativa.`,
          code: p.ifBlock('puntos >= 10', p.print('"Nivel desbloqueado"'), p.print('"Sigue practicando"')),
          tip: `En ${lang}, presta especial atención a la estructura de ${p.keywordIf}.`,
        },
        {
          heading: 'Combinar lógica clara',
          explanation:
            'Mantén las condiciones simples y legibles. Si tienes muchas reglas seguidas, sepáralas en variables con nombres claros antes de evaluarlas.',
          code: [p.varDecl('puntos', '12', 'num'), p.ifBlock('puntos >= 10', p.print('"Aprobado"'), p.print('"Reintentar"'))].join('\n'),
          tip: p.commonMistake,
        },
      ],
      fullCodeExample: [
        p.varDecl('puntos', '12', 'num'),
        p.ifBlock('puntos >= 10', p.print('"Aprobado"'), p.print('"Sigue intentando"')),
      ].join('\n'),
      challenge: {
        prompt: `Escribe una condición en ${lang} que revise una variable llamada edad e imprima si puede entrar a un torneo (edad >= 13).`,
        hint: 'Primero declara la variable edad con un número y luego usa una comparación con >=.',
        expectedIdea: 'Bloque condicional que maneja ambos casos (>= 13 y menor a 13).',
      },
      nextTopicSuggestion: `Bucles y repeticiones en ${lang}`,
    }),
  },
  {
    key: 'bucles',
    titlePrefix: 'Bucles y repeticiones',
    objective: (lang) =>
      `Repetir tareas automáticamente en ${lang} sin copiar y pegar código.`,
    build: (lang, p, level) => ({
      title: `Bucles y repeticiones en ${lang}`,
      objective: `Dominar ${p.keywordLoop} para automatizar secuencias repetitivas en ${lang} (${level}).`,
      estimatedMinutes: 10,
      steps: [
        {
          heading: 'Repetir una cantidad exacta de veces',
          explanation: `Un bucle evita escribir la misma instrucción una y otra vez. Solo defines el contador, el límite y el bloque que se repetirá.`,
          code: p.forLoop('i', 5, p.print('i')),
          tip: 'Verifica siempre que el contador avance para evitar bucles infinitos.',
        },
        {
          heading: 'Pensar en pasos pequeños',
          explanation:
            'Antes de escribir el bucle, anota qué debe pasar en una sola vuelta. Luego coloca esa acción dentro del cuerpo del ciclo.',
          code: p.forLoop('paso', 3, p.print('"Repetición"')),
          tip: p.runTip,
        },
      ],
      fullCodeExample: p.forLoop('i', 5, p.print('i')),
      challenge: {
        prompt: `Crea un bucle en ${lang} que imprima los números de una cuenta del 1 al 4 (o de 0 a 3).`,
        hint: `Usa ${p.keywordLoop} cambiando el límite a 4.`,
        expectedIdea: 'Ciclo finito que imprime 4 valores consecutivos.',
      },
      nextTopicSuggestion: `Funciones reutilizables en ${lang}`,
    }),
  },
  {
    key: 'funciones',
    titlePrefix: 'Funciones reutilizables',
    objective: (lang) =>
      `Organizar tu código en funciones reutilizables en ${lang}.`,
    build: (lang, p, level) => ({
      title: `Funciones y parámetros en ${lang}`,
      objective: `Encapsular lógica reutilizable y devolver resultados en ${lang} (${level}).`,
      estimatedMinutes: 11,
      steps: [
        {
          heading: '¿Para qué sirve una función?',
          explanation: `Una función agrupa instrucciones bajo un nombre descriptivo. Puedes llamarla las veces que quieras con distintos datos de entrada (parámetros).`,
          code: p.sampleGreeting,
          tip: 'Una buena función hace una sola tarea clara y tiene un verbo en su nombre.',
        },
        {
          heading: 'Recibir datos y devolver un resultado',
          explanation:
            'Devolver un valor te permite usarlo en operaciones posteriores, imprimirlo o combinarlo con otras funciones.',
          code: p.funcDecl('doblar', 'numero', 'numero * 2', '7'),
          tip: p.commonMistake,
        },
      ],
      fullCodeExample: p.funcDecl('doblar', 'numero', 'numero * 2', '7'),
      challenge: {
        prompt: `Crea una función en ${lang} llamada sumarBonus que reciba puntos y devuelva puntos + 10.`,
        hint: 'Sigue la estructura exacta de la función doblar, cambiando el nombre y la operación a + 10.',
        expectedIdea: 'Función con un parámetro numérico y retorno calculado.',
      },
      nextTopicSuggestion: `Listas y colecciones en ${lang}`,
    }),
  },
  {
    key: 'colecciones',
    titlePrefix: 'Listas y colecciones de datos',
    objective: (lang) =>
      `Guardar varios elementos relacionados y recorrerlos ordenadamente en ${lang}.`,
    build: (lang, p, level) => ({
      title: `Colecciones y recorridos en ${lang}`,
      objective: `Agrupar múltiples datos bajo una sola estructura y procesarlos en ${lang} (${level}).`,
      estimatedMinutes: 12,
      steps: [
        {
          heading: 'Crear una colección de elementos',
          explanation: `En lugar de crear variables separadas como item1, item2 e item3, agrupa los valores en una lista o arreglo.`,
          code: p.listDecl('lenguajes', ['"Python"', '"JavaScript"', '"SQL"']),
          tip: p.runTip,
        },
        {
          heading: 'Recorrer cada elemento automáticamente',
          explanation:
            'Al combinar una lista con un bucle puedes procesar 3 o 3,000 elementos con exactamente las mismas líneas de código.',
          code: [
            p.listDecl('lenguajes', ['"Python"', '"JavaScript"', '"SQL"']),
            p.listLoop('lenguajes', 'lang', p.print('lang')),
          ].join('\n'),
          tip: 'Usa nombres en plural para listas (lenguajes) y singular para cada elemento (lang).',
        },
      ],
      fullCodeExample: [
        p.listDecl('lenguajes', ['"Python"', '"JavaScript"', '"SQL"']),
        p.listLoop('lenguajes', 'lang', p.print('lang')),
      ].join('\n'),
      challenge: {
        prompt: `Crea una lista con 3 metas de estudio en ${lang} y recórrela mostrando cada una.`,
        hint: 'Usa un bucle sobre la lista recién creada.',
        expectedIdea: 'Colección con 3 cadenas y recorrido completo.',
      },
      nextTopicSuggestion: `Estructuras y mini proyecto en ${lang}`,
    }),
  },
  {
    key: 'proyecto',
    titlePrefix: 'Estructuras y mini proyecto',
    objective: (lang) =>
      `Modelar un objeto o entidad real y actualizar su estado en ${lang}.`,
    build: (lang, p, level) => ({
      title: `Mini proyecto: sistema de puntos en ${lang}`,
      objective: `Integrar variables, funciones y datos estructurados en un mini proyecto de ${lang} (${level}).`,
      estimatedMinutes: 14,
      steps: [
        {
          heading: 'Diseñar el modelo de datos',
          explanation:
            'En proyectos reales agrupamos los datos relacionados (nombre, puntos) junto con las acciones que los modifican (sumar puntos).',
          code: p.classOrStruct,
          tip: 'Empieza siempre con la versión más pequeña que funcione y luego agrega detalles.',
        },
        {
          heading: 'Probar tu mini proyecto paso a paso',
          explanation:
            'Verifica tres casos: valor inicial correcto, suma positiva de puntos y lectura final del estado actualizado.',
          code: p.funcDecl('calcularRango', 'puntos', 'puntos + 5', '10'),
          tip: 'Anota tus ideas y pruebas en la pestaña "Mis notas" para repasar sin conexión.',
        },
      ],
      fullCodeExample: p.classOrStruct,
      challenge: {
        prompt: `Amplía el ejemplo en ${lang} para permitir restar puntos cuando se comete un error, evitando que bajen de 0.`,
        hint: 'Combina un condicional (if) dentro del método o función de actualización.',
        expectedIdea: 'Actualización segura de puntuación con límite mínimo en 0.',
      },
      nextTopicSuggestion: `Variables y tipos de datos en ${lang}`,
    }),
  },
];

export function buildOfflineLesson(
  languageId: string,
  languageName: string,
  level: DifficultyLevel,
  lessonNumber = 1,
  topicHint?: string,
  completedTopics: string[] = [],
): LessonContent {
  const profile = getSyntaxProfile(languageId);
  const hintLower = (topicHint || '').toLowerCase();

  let selected = MODULES[(Math.max(1, lessonNumber) - 1) % MODULES.length];

  if (hintLower) {
    const matched =
      (hintLower.includes('var') || hintLower.includes('tipo') ? MODULES[0] : null) ||
      (hintLower.includes('if') || hintLower.includes('condi') || hintLower.includes('lógica') ? MODULES[1] : null) ||
      (hintLower.includes('bucl') || hintLower.includes('ciclo') || hintLower.includes('for') || hintLower.includes('while') ? MODULES[2] : null) ||
      (hintLower.includes('func') || hintLower.includes('métod') || hintLower.includes('param') ? MODULES[3] : null) ||
      (hintLower.includes('list') || hintLower.includes('array') || hintLower.includes('arregl') || hintLower.includes('colecc') ? MODULES[4] : null) ||
      (hintLower.includes('proy') || hintLower.includes('clas') || hintLower.includes('objet') || hintLower.includes('struct') ? MODULES[5] : null);
    if (matched) selected = matched;
  } else if (completedTopics.length > 0) {
    const nextUnfinished = MODULES.find(
      (mod) => !completedTopics.some((t) => t.toLowerCase().includes(mod.titlePrefix.toLowerCase())),
    );
    if (nextUnfinished) selected = nextUnfinished;
  }

  const built = selected.build(languageName, profile, level);
  if (topicHint && topicHint.trim().length > 0) {
    return {
      ...built,
      title: `${built.title} — ${topicHint.trim()}`,
    };
  }
  return built;
}

export function buildOfflineTutorReply(
  languageId: string,
  languageName: string,
  lesson: LessonContent | null,
  userMessage: string,
): string {
  const q = userMessage.toLowerCase();
  const profile = getSyntaxProfile(languageId);

  if (q.includes('pista') || q.includes('reto') || q.includes('ayuda') || q.includes('no entiendo')) {
    if (lesson) {
      return `En modo sin internet te ayudo paso a paso con "${lesson.title}":\n\n• Idea principal: ${lesson.objective}\n• Pista del reto: ${lesson.challenge.hint}\n• Revisa este ejemplo base:\n${lesson.fullCodeExample}`;
    }
    return `Estás estudiando ${languageName} sin internet. Abre una lección y dime qué parte quieres repasar (variables, condicionales, bucles, funciones o listas).`;
  }

  if (q.includes('ejemplo') || q.includes('código') || q.includes('codigo')) {
    const snippet = lesson?.fullCodeExample || profile.sampleGreeting;
    return `Aquí tienes un ejemplo práctico en ${languageName}:\n\n${snippet}\n\nConsejo: ${profile.runTip}`;
  }

  if (q.includes('error') || q.includes('falla') || q.includes('bug')) {
    return `Errores más comunes en ${languageName}:\n\n• ${profile.commonMistake}\n• Verifica nombres de variables (mayúsculas y minúsculas).\n• Prueba dividir tu código en pasos pequeños y revisar cada resultado.`;
  }

  if (q.includes('variable') || q.includes('tipo')) {
    return `Una variable guarda un dato con nombre para reutilizarlo en ${languageName}:\n\n${profile.varDecl('puntos', '10', 'num')}\n${profile.print('puntos')}`;
  }

  if (q.includes('condi') || q.includes('if') || q.includes('else')) {
    return `Los condicionales en ${languageName} usan ${profile.keywordIf} para tomar decisiones:\n\n${profile.ifBlock('puntos >= 10', profile.print('"Aprobado"'), profile.print('"Sigue practicando"'))}`;
  }

  if (q.includes('bucl') || q.includes('ciclo') || q.includes('for') || q.includes('while')) {
    return `Para repetir acciones en ${languageName} usa ${profile.keywordLoop}:\n\n${profile.forLoop('i', 4, profile.print('i'))}`;
  }

  if (q.includes('funcion') || q.includes('función') || q.includes('def')) {
    return `Las funciones organizan tu código con ${profile.keywordFunc}:\n\n${profile.funcDecl('doblar', 'n', 'n * 2', '5')}`;
  }

  if (q.includes('lista') || q.includes('array') || q.includes('arregl')) {
    return `Así se agrupa y recorre una lista en ${languageName}:\n\n${profile.listDecl('items', ['"uno"', '"dos"', '"tres"'])}\n${profile.listLoop('items', 'item', profile.print('item'))}`;
  }

  return `Tutor local (sin internet) · ${languageName}:\n\n${lesson ? `Ahora estás en "${lesson.title}". ` : ''}Puedo ayudarte al instante si me escribes:\n• "dame una pista"\n• "dame un ejemplo"\n• "error común"\n• o el tema: variables, condicionales, bucles, funciones o listas.\n\nConsejo rápido: ${profile.runTip}`;
}

export function buildOfflineExam(
  languageId: string,
  languageName: string,
  difficulty: DifficultyLevel,
  questionCount: number,
  focusTopic?: string,
): ExamData {
  const p = getSyntaxProfile(languageId);
  const pool: ExamQuestion[] = [
    {
      question: `¿Para qué sirve principalmente una variable en ${languageName}?`,
      codeSnippet: p.varDecl('puntos', '10', 'num'),
      options: [
        'Guardar un dato bajo un nombre para reutilizarlo o actualizarlo',
        'Acelerar automáticamente la conexión a internet',
        'Eliminar archivos del sistema operativo',
        'Cambiar el brillo de la pantalla',
      ],
      correctIndex: 0,
      explanation: 'Una variable etiqueta un espacio en memoria para almacenar, leer y modificar valores durante la ejecución.',
    },
    {
      question: `En ${languageName}, ¿qué estructura permite tomar decisiones según una condición verdadera o falsa?`,
      codeSnippet: p.ifBlock('puntos >= 10', p.print('"OK"'), p.print('"NO"')),
      options: [
        'Una tabla de colores',
        `Un condicional (${p.keywordIf})`,
        'Un comentario de una línea',
        'Una fuente tipográfica',
      ],
      correctIndex: 1,
      explanation: `Los condicionales (${p.keywordIf}) evalúan si una expresión lógica se cumple para elegir qué bloque ejecutar.`,
    },
    {
      question: `¿Cuál es la ventaja principal de usar un bucle en ${languageName}?`,
      codeSnippet: p.forLoop('i', 3, p.print('i')),
      options: [
        'Repetir una instrucción varias veces sin duplicar código',
        'Desactivar todas las validaciones de datos',
        'Guardar contraseñas sin protección',
        'Evitar declarar variables',
      ],
      correctIndex: 0,
      explanation: 'Los bucles automatizan tareas repetitivas y facilitan recorrer listas o contadores.',
    },
    {
      question: `¿Qué problema evita crear una función reutilizable en ${languageName}?`,
      codeSnippet: p.funcDecl('doblar', 'x', 'x * 2', '4'),
      options: [
        'Repetir el mismo bloque de lógica en varios lugares',
        'Tener que guardar el archivo con extensión ' + p.fileExt,
        'Usar nombres descriptivos',
        'Necesitar parámetros de entrada',
      ],
      correctIndex: 0,
      explanation: 'Las funciones encapsulan una tarea concreta para llamarla con diferentes datos sin duplicar código.',
    },
    {
      question: `¿Qué sucede si un bucle nunca modifica su condición de parada?`,
      options: [
        'Se convierte en un bucle infinito',
        'Se convierte en una constante',
        'Borra el historial de exámenes',
        'Se ejecuta exactamente una vez y termina',
      ],
      correctIndex: 0,
      explanation: 'Si la condición siempre permanece verdadera, el programa se queda repitiendo el ciclo indefinidamente.',
    },
    {
      question: `¿Qué error frecuente conviene vigilar al programar en ${languageName}?`,
      options: [
        p.commonMistake,
        'Usar nombres claros en variables',
        'Dividir el código en funciones pequeñas',
        'Probar el programa con varios ejemplos',
      ],
      correctIndex: 0,
      explanation: `En ${languageName}, es clave recordar: ${p.commonMistake}`,
    },
    {
      question: `¿Qué tipo de dato representa un valor que solo puede ser verdadero o falso?`,
      codeSnippet: p.varDecl('activo', 'true', 'bool'),
      options: ['Booleano', 'Cadena de texto larga', 'Archivo de imagen', 'Comentario'],
      correctIndex: 0,
      explanation: 'Los booleanos almacenan estados binarios (true/false) muy usados en condicionales.',
    },
    {
      question: `¿Por qué conviene agrupar elementos relacionados en una lista o colección?`,
      codeSnippet: p.listDecl('lenguajes', ['"Python"', '"JS"', '"SQL"']),
      options: [
        'Permite recorrer y procesar todos los elementos con un solo bucle',
        'Hace que el código sea más difícil de leer',
        'Impide agregar más de dos elementos',
        'Reemplaza la necesidad de pantallas',
      ],
      correctIndex: 0,
      explanation: 'Una lista reúne valores bajo una estructura ordenada para iterarlos, filtrarlos o contarlos.',
    },
    {
      question: `¿Qué práctica mejora la legibilidad del código en ${languageName}?`,
      options: [
        'Usar nombres descriptivos para variables y funciones',
        'Nombrar todo como x1, x2, x3 sin contexto',
        'Escribir todo el programa en una sola línea',
        'Omitir por completo las pruebas',
      ],
      correctIndex: 0,
      explanation: 'Los nombres claros permiten entender el propósito de cada bloque semanas después de escribirlo.',
    },
    {
      question: `¿Cuál es una buena estrategia para depurar un error en ${languageName}?`,
      options: [
        'Dividir el problema y comprobar el valor de cada variable paso a paso',
        'Cambiar líneas al azar hasta que deje de fallar',
        'Ignorar los mensajes de error',
        'Borrar todo el proyecto cada vez',
      ],
      correctIndex: 0,
      explanation: 'Rastrear valores intermedios y aislar el paso exacto donde falla te lleva rápido a la causa real.',
    },
    {
      question: `En ${languageName}, ¿qué valor devuelve una función como doblar(7)?`,
      codeSnippet: p.funcDecl('doblar', 'n', 'n * 2', '7'),
      options: ['14', '7', '9', '2'],
      correctIndex: 0,
      explanation: 'La función recibe n = 7 y retorna n * 2, cuyo resultado es 14.',
    },
    {
      question: `¿Qué ocurre al comparar dos valores en lugar de asignar uno nuevo?`,
      options: [
        'Se evalúa si cumplen una relación (como ==, >= o <) sin sobrescribir la variable',
        'Siempre se borra la variable original',
        'Se reinicia la aplicación',
        'Se duplica la memoria RAM',
      ],
      correctIndex: 0,
      explanation: 'Asignar guarda un valor en la variable; comparar produce true o false para tomar decisiones.',
    },
    {
      question: `¿Qué significa devolver (return) un valor desde una función?`,
      options: [
        'Entregar el resultado al lugar desde donde se llamó la función',
        'Cerrar definitivamente el programa',
        'Crear un nuevo lenguaje de programación',
        'Desactivar los comentarios',
      ],
      correctIndex: 0,
      explanation: 'return permite reutilizar el cálculo de una función dentro de otra expresión o variable.',
    },
    {
      question: `Si una lista tiene 3 elementos, ¿qué operación recorre todos sin omitir ninguno?`,
      codeSnippet: p.listLoop('lista', 'elemento', p.print('elemento')),
      options: [
        'Iterar sobre cada elemento de principio a fin con un bucle',
        'Imprimir solo el primero tres veces',
        'Convertir la lista en un número negativo',
        'Eliminar el segundo elemento antes de empezar',
      ],
      correctIndex: 0,
      explanation: 'Recorrer la colección con un bucle procesa dinámicamente todos los elementos sin importar su cantidad.',
    },
    {
      question: `¿Cuál es un consejo clave para dominar ${languageName} (${difficulty})?`,
      options: [
        p.runTip,
        'Memorizar sin escribir ni probar ningún ejemplo',
        'Evitar leer tus propios apuntes',
        'Saltarse siempre las validaciones básicas',
      ],
      correctIndex: 0,
      explanation: `Practicar frecuentemente aplicando esta regla acelera tu progreso: ${p.runTip}`,
    },
  ];

  // Rotate slightly per language/difficulty/topic so repeated exams feel varied
  const seedStr = `${languageId}-${difficulty}-${focusTopic || ''}-${Date.now() % 7}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % 997;
  }

  const rotated = [...pool.slice(hash % pool.length), ...pool.slice(0, hash % pool.length)];
  const count = Math.min(pool.length, Math.max(5, questionCount));
  const selectedQuestions = rotated.slice(0, count).map((q, idx) => {
    const shift = (hash + idx) % q.options.length;
    const shiftedOptions = q.options.map((_, i) => q.options[(i + shift) % q.options.length]);
    const newCorrectIndex = (q.correctIndex - shift + q.options.length) % q.options.length;
    return {
      ...q,
      options: shiftedOptions,
      correctIndex: newCorrectIndex,
    };
  });

  return {
    title: focusTopic
      ? `Examen local de ${languageName}: ${focusTopic}`
      : `Examen local de ${languageName} (${difficulty})`,
    summary: `Evaluación sin internet de ${count} preguntas con explicaciones paso a paso.`,
    questions: selectedQuestions,
  };
}
