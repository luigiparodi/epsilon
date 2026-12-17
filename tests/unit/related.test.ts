import { describe, expect, it } from 'vitest';
import {
  RELATED_LIMIT,
  rankRelated,
  relatedScore,
} from '@/modules/content/related';

interface Entry {
  id: string;
  postType: 'article' | 'deep_dive' | 'case_study';
  tags?: Array<{ slug: string; label: string }>;
  series?: { slug: string; title: string; order: number };
  publishedAt?: Date;
}

const current: Entry & { id: string } = {
  id: 'actual',
  postType: 'article',
  tags: [
    { slug: 'diseno', label: 'Diseño' },
    { slug: 'mongodb', label: 'MongoDB' },
  ],
  series: { slug: 'construir-epsilon', title: 'Construir Epsilon', order: 1 },
  publishedAt: new Date('2026-12-01T00:00:00.000Z'),
};

function entry(overrides: Partial<Entry> & { id: string }): Entry {
  return {
    postType: 'article',
    ...overrides,
  };
}

describe('contenido relacionado', () => {
  it('pondera serie, etiquetas compartidas y tipo', () => {
    expect(
      relatedScore(
        entry({
          id: 'a',
          postType: 'article',
          tags: [{ slug: 'diseno', label: 'Diseño' }],
          series: { slug: 'construir-epsilon', title: 'Construir Epsilon', order: 2 },
        }),
        current,
      ),
    ).toBe(6);

    expect(
      relatedScore(
        entry({ id: 'b', postType: 'case_study', tags: [{ slug: 'diseno', label: 'Diseño' }] }),
        current,
      ),
    ).toBe(2);
  });

  it('excluye la entrada actual aunque se pase como candidata', () => {
    const result = rankRelated([current, entry({ id: 'otra' })], current, (item) => item.id);

    expect(result.map((item) => item.id)).toEqual(['otra']);
  });

  it('prioriza mayor puntuación y desempata por fecha reciente', () => {
    const result = rankRelated(
      [
        entry({ id: 'vieja', publishedAt: new Date('2026-01-01T00:00:00.000Z') }),
        entry({
          id: 'serie',
          series: { slug: 'construir-epsilon', title: 'Construir Epsilon', order: 2 },
          publishedAt: new Date('2026-01-02T00:00:00.000Z'),
        }),
        entry({
          id: 'diseno',
          tags: [{ slug: 'diseno', label: 'Diseño' }],
          publishedAt: new Date('2026-01-03T00:00:00.000Z'),
        }),
        entry({ id: 'nueva', publishedAt: new Date('2026-06-01T00:00:00.000Z') }),
      ],
      current,
      (item) => item.id,
      3,
    );

    expect(result.map((item) => item.id)).toEqual(['serie', 'diseno', 'nueva']);
  });

  it('limita a tres por defecto y ordena de forma estable', () => {
    const candidates = Array.from({ length: 5 }, (_, index) => entry({ id: `e${index}` }));
    const result = rankRelated(candidates, current, (item) => item.id);

    expect(RELATED_LIMIT).toBe(3);
    expect(result.map((item) => item.id)).toEqual(['e0', 'e1', 'e2']);
  });
});
