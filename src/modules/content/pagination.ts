export const BLOG_PAGE_SIZE = 10;

/** El portafolio usa una cuadrícula de tres columnas en escritorio. */
export const WORK_PAGE_SIZE = 9;

/** Archivo de etiqueta y resultados de búsqueda comparten densidad de lista. */
export const TAG_PAGE_SIZE = 10;
export const SEARCH_PAGE_SIZE = 10;

const MAX_PAGE = 10_000;

/** Normaliza `?page=` sin romper con valores repetidos, negativos o no numéricos. */
export function parsePageParam(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;

  if (!raw) {
    return 1;
  }

  const page = Number.parseInt(raw, 10);

  if (!Number.isFinite(page) || page < 1) {
    return 1;
  }

  return Math.min(page, MAX_PAGE);
}
