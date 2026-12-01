import { createHighlighter, type Highlighter } from 'shiki';

/** Variante de alto contraste: cumple WCAG AA para texto de código sobre blanco. */
const THEME = 'github-light-high-contrast';

/**
 * Lenguajes precargados. El contenido de un blog personal no necesita todos los
 * que trae Shiki; una lista corta reduce el costo de arranque del proceso.
 */
const LANGUAGE_IDS = [
  'typescript',
  'tsx',
  'javascript',
  'jsx',
  'json',
  'bash',
  'css',
  'html',
  'markdown',
  'sql',
  'yaml',
  'python',
  'go',
  'rust',
  'java',
  'c',
  'cpp',
  'diff',
  'text',
] as const;

type LanguageId = (typeof LANGUAGE_IDS)[number];

const LANGUAGE_ALIASES: Readonly<Record<string, LanguageId>> = {
  ts: 'typescript',
  typescript: 'typescript',
  tsx: 'tsx',
  js: 'javascript',
  javascript: 'javascript',
  jsx: 'jsx',
  json: 'json',
  bash: 'bash',
  sh: 'bash',
  shell: 'bash',
  shellscript: 'bash',
  zsh: 'bash',
  css: 'css',
  html: 'html',
  xml: 'html',
  md: 'markdown',
  markdown: 'markdown',
  mdx: 'markdown',
  sql: 'sql',
  yaml: 'yaml',
  yml: 'yaml',
  py: 'python',
  python: 'python',
  go: 'go',
  rust: 'rust',
  rs: 'rust',
  java: 'java',
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  diff: 'diff',
  txt: 'text',
  text: 'text',
  plaintext: 'text',
};

const languageSet: ReadonlySet<string> = new Set(LANGUAGE_IDS);

/**
 * Devuelve un identificador de lenguaje que Shiki tiene cargado. Cualquier
 * lenguaje desconocido cae en `text` para que el bloque siempre se renderice.
 */
export function normalizeLanguage(language: string): LanguageId {
  const key = language.trim().toLowerCase();
  const resolved = LANGUAGE_ALIASES[key];

  return resolved && languageSet.has(resolved) ? resolved : 'text';
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

type HighlighterGlobal = typeof globalThis & {
  __epsilonHighlighter?: Promise<Highlighter>;
};

const globalScope = globalThis as HighlighterGlobal;

function getHighlighter(): Promise<Highlighter> {
  globalScope.__epsilonHighlighter ??= createHighlighter({
    themes: [THEME],
    langs: [...LANGUAGE_IDS],
  });

  return globalScope.__epsilonHighlighter;
}

const MAX_CACHE_ENTRIES = 100;
const htmlCache = new Map<string, string>();

export interface HighlightInput {
  language: string;
  code: string;
  highlightLines?: number[];
}

/**
 * Resalta el código en el servidor. Devuelve HTML de Shiki, o un bloque plano
 * escapado si el resaltador falla: el contenido nunca se pierde por un error de
 * resaltado.
 */
export async function highlightCode({
  language,
  code,
  highlightLines = [],
}: HighlightInput): Promise<string> {
  const lang = normalizeLanguage(language);
  const lines = [...new Set(highlightLines.filter((line) => line >= 1))].sort((a, b) => a - b);
  const cacheKey = `${lang}\u0000${lines.join(',')}\u0000${code}`;
  const cached = htmlCache.get(cacheKey);

  if (cached !== undefined) {
    return cached;
  }

  try {
    const highlighter = await getHighlighter();
    const html = highlighter.codeToHtml(code, {
      lang,
      theme: THEME,
      transformers:
        lines.length > 0
          ? [
              {
                name: 'highlight-lines',
                line(node, line) {
                  if (lines.includes(line)) {
                    this.addClassToHast(node, 'highlighted-line');
                  }
                },
              },
            ]
          : [],
    });

    if (htmlCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = htmlCache.keys().next().value;

      if (oldest !== undefined) {
        htmlCache.delete(oldest);
      }
    }

    htmlCache.set(cacheKey, html);
    return html;
  } catch (error) {
    console.warn(
      `[content] No se pudo resaltar el bloque de código (${lang}): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );

    return `<pre class="shiki-fallback"><code>${escapeHtml(code)}</code></pre>`;
  }
}
