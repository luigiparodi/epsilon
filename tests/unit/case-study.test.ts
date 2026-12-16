import { describe, expect, it } from 'vitest';
import {
  CASE_STUDY_LINKS_MAX,
  CASE_STUDY_STACK_MAX_ITEMS,
  isCaseStudyComplete,
  parseCaseStudy,
} from '@/modules/content/case-study';

const now = new Date('2026-12-15T12:00:00.000Z');

const complete = {
  role: ' Tech lead ',
  year: 2026,
  stack: ['Next.js', 'TypeScript', 'Next.js'],
  outcomes: [{ label: 'Latencia', value: '−40 %' }],
  links: [
    {
      label: 'Repositorio',
      url: 'https://github.com/luigiparodi/epsilon',
      kind: 'repo',
    },
  ],
};

describe('ficha de caso de estudio', () => {
  it('normaliza el rol, el stack y los enlaces', () => {
    const result = parseCaseStudy(JSON.stringify(complete), now);

    expect(result).toEqual({
      ok: true,
      data: {
        role: 'Tech lead',
        year: 2026,
        stack: ['Next.js', 'TypeScript'],
        outcomes: [{ label: 'Latencia', value: '−40 %' }],
        links: complete.links,
      },
    });
  });

  it('acepta el stack como texto separado por comas', () => {
    const result = parseCaseStudy({ role: 'Diseño', year: 2026, stack: 'Figma, CSS' }, now);

    expect(result.ok && result.data?.stack).toEqual(['Figma', 'CSS']);
  });

  it('trata un formulario vacío como ficha ausente', () => {
    expect(parseCaseStudy(undefined, now)).toEqual({ ok: true });
    expect(parseCaseStudy('   ', now)).toEqual({ ok: true });
    expect(parseCaseStudy({}, now)).toEqual({ ok: true });
  });

  it('rechaza JSON ilegible, años fuera de rango y URLs no http', () => {
    expect(parseCaseStudy('{no-es-json', now)).toMatchObject({ ok: false });
    expect(parseCaseStudy({ role: 'X', year: 1999 }, now)).toMatchObject({ ok: false });
    expect(
      parseCaseStudy(
        { role: 'X', year: 2026, links: [{ label: 'Mal', url: 'javascript:alert(1)', kind: 'other' }] },
        now,
      ),
    ).toMatchObject({ ok: false });
  });

  it('limita el stack y los enlaces', () => {
    const tooManyStack = parseCaseStudy(
      {
        role: 'X',
        year: 2026,
        stack: Array.from({ length: CASE_STUDY_STACK_MAX_ITEMS + 1 }, (_, index) => `T${index}`),
      },
      now,
    );
    const tooManyLinks = parseCaseStudy(
      {
        role: 'X',
        year: 2026,
        links: Array.from({ length: CASE_STUDY_LINKS_MAX + 1 }, (_, index) => ({
          label: `L${index}`,
          url: 'https://example.com',
          kind: 'other',
        })),
      },
      now,
    );

    expect(tooManyStack).toMatchObject({ ok: false });
    expect(tooManyLinks).toMatchObject({ ok: false });
  });

  it('solo considera completo un caso con rol, año y stack', () => {
    expect(isCaseStudyComplete(undefined)).toBe(false);
    expect(isCaseStudyComplete({ stack: [], outcomes: [], links: [] })).toBe(false);
    expect(
      isCaseStudyComplete({ role: 'Rol', year: 2026, stack: [], outcomes: [], links: [] }),
    ).toBe(false);
    expect(
      isCaseStudyComplete({ role: 'Rol', year: 2026, stack: ['TS'], outcomes: [], links: [] }),
    ).toBe(true);
  });
});
