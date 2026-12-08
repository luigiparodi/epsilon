import { describe, expect, it } from 'vitest';
import { COMMENT_MAX_LENGTH, normalizeCommentBody } from '@/modules/comments/comment';

describe('normalizeCommentBody', () => {
  it('recorta, unifica saltos y conserva párrafos', () => {
    const result = normalizeCommentBody('  Hola\r\n\r\n\r\nmundo  \n');

    expect(result).toEqual({ ok: true, value: 'Hola\n\nmundo' });
  });

  it('rechaza cuerpos demasiado cortos o vacíos', () => {
    expect(normalizeCommentBody('   ')).toEqual({
      ok: false,
      message: 'Escribe al menos 2 caracteres.',
    });
    expect(normalizeCommentBody('a').ok).toBe(false);
  });

  it('rechaza cuerpos que superan el máximo', () => {
    const result = normalizeCommentBody('a'.repeat(COMMENT_MAX_LENGTH + 1));

    expect(result.ok).toBe(false);
  });

  it('acepta exactamente el máximo', () => {
    const result = normalizeCommentBody('a'.repeat(COMMENT_MAX_LENGTH));

    expect(result.ok).toBe(true);
  });
});
