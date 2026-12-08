export const COMMENT_MAX_LENGTH = 2_000;
export const COMMENT_MIN_LENGTH = 2;
export const COMMENT_MAX_DEPTH = 1;
/** Raíces visibles que se cargan por entrada; las respuestas siempre acompañan. */
export const COMMENT_ROOT_LIMIT = 50;

export type CommentBodyResult =
  | { ok: true; value: string }
  | { ok: false; message: string };

/**
 * Normaliza saltos de línea y espacios finales sin colapsar los párrafos.
 * El cuerpo se guarda como texto plano; el render lo escapa.
 */
export function normalizeCommentBody(input: string): CommentBodyResult {
  const value = input
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/u, ''))
    .join('\n')
    .replace(/\n{3,}/gu, '\n\n')
    .trim();

  if (value.length < COMMENT_MIN_LENGTH) {
    return { ok: false, message: 'Escribe al menos 2 caracteres.' };
  }

  if (value.length > COMMENT_MAX_LENGTH) {
    return {
      ok: false,
      message: `El comentario no puede superar los ${COMMENT_MAX_LENGTH.toLocaleString('es-AR')} caracteres.`,
    };
  }

  return { ok: true, value };
}
