import { describe, expect, it } from 'vitest';
import { highlightCode, normalizeLanguage } from '@/modules/content/highlight';

describe('resaltado de código', () => {
  it('normaliza alias de lenguaje y cae en text', () => {
    expect(normalizeLanguage('TS')).toBe('typescript');
    expect(normalizeLanguage('c++')).toBe('cpp');
    expect(normalizeLanguage('shell')).toBe('bash');
    expect(normalizeLanguage('desconocido')).toBe('text');
  });

  it('resalta el código en el servidor', async () => {
    const html = await highlightCode({ language: 'ts', code: 'const a = 1;' });

    expect(html).toContain('<pre');
    expect(html).toContain('const');
  });

  it('marca las líneas resaltadas con una clase', async () => {
    const html = await highlightCode({
      language: 'ts',
      code: 'const a = 1;\nconst b = 2;',
      highlightLines: [2],
    });

    expect(html).toContain('highlighted-line');
  });

  it('neutraliza las etiquetas del código aunque no se resalte', async () => {
    const html = await highlightCode({
      language: 'no-existe',
      code: '<script>alert(1)</script>',
    });

    expect(html).not.toContain('<script>');
    expect(html).toContain('alert(1)');
  });
});
