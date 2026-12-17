export const MAX_SLUG_LENGTH = 80;

/**
 * Slugs que no deben usarse en una entrada. Se comparan contra el slug ya
 * normalizado, así que `sitemap.xml` aparece como `sitemap-xml`.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'admin',
  'api',
  'auth',
  'account',
  'login',
  'logout',
  'registro',
  'cuenta',
  'panel',
  'blog',
  'work',
  'preview',
  'sobre',
  'escritos',
  'gracias',
  'assets',
  'images',
  'static',
  'public',
  'fonts',
  'feed',
  'rss',
  'search',
  'tags',
  'series',
  'categorias',
  'privacidad',
  'terminos',
  'contacto',
  'next',
  'favicon-ico',
  'robots-txt',
  'sitemap-xml',
]);

/**
 * Convierte un texto en un slug ASCII: separa acentos, pasa a minúsculas,
 * reemplaza cualquier secuencia no alfanumérica por un guion y recorta los
 * guiones de los extremos.
 */
export function normalizeSlug(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export type SlugValidationResult =
  | { ok: true; slug: string }
  | { ok: false; reason: 'empty' | 'too_long' | 'reserved'; message: string };

export function validateSlug(input: string): SlugValidationResult {
  const slug = normalizeSlug(input);

  if (!slug) {
    return {
      ok: false,
      reason: 'empty',
      message: 'El slug no puede quedar vacío. Usa letras o números.',
    };
  }

  if (slug.length > MAX_SLUG_LENGTH) {
    return {
      ok: false,
      reason: 'too_long',
      message: `El slug no puede superar los ${MAX_SLUG_LENGTH} caracteres.`,
    };
  }

  if (RESERVED_SLUGS.has(slug)) {
    return {
      ok: false,
      reason: 'reserved',
      message: 'Ese slug está reservado. Elige otro.',
    };
  }

  return { ok: true, slug };
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(normalizeSlug(slug));
}
