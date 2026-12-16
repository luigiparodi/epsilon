import { describe, expect, it } from 'vitest';
import {
  canApplyPublicationAction,
  countRenderableBlocks,
  decidePublication,
} from '@/modules/content/publication';
import { LEGACY_CONTENT_SCHEMA_VERSION } from '@/modules/content/blocks';
import { RICH_CONTENT_SCHEMA_VERSION } from '@/modules/content/rich-blocks';

const now = new Date('2026-12-02T12:00:00.000Z');
const past = new Date('2026-11-01T12:00:00.000Z');
const future = new Date('2026-12-10T12:00:00.000Z');
const cover = '/images/covers/epsilon.webp';

describe('transiciones de publicación', () => {
  it('solo permite las transiciones declaradas', () => {
    expect(canApplyPublicationAction('publish', 'draft')).toBe(true);
    expect(canApplyPublicationAction('publish', 'scheduled')).toBe(true);
    expect(canApplyPublicationAction('publish', 'archived')).toBe(true);
    expect(canApplyPublicationAction('publish', 'published')).toBe(false);
    expect(canApplyPublicationAction('unpublish', 'published')).toBe(true);
    expect(canApplyPublicationAction('unpublish', 'scheduled')).toBe(true);
    expect(canApplyPublicationAction('unpublish', 'draft')).toBe(false);
    expect(canApplyPublicationAction('archive', 'published')).toBe(true);
    expect(canApplyPublicationAction('restore', 'archived')).toBe(true);
    expect(canApplyPublicationAction('restore', 'draft')).toBe(false);
  });

  it('publica un borrador con la fecha actual', () => {
    expect(
      decidePublication({
        action: 'publish',
        currentStatus: 'draft',
        blockCount: 1,
        coverImage: cover,
        now,
      }),
    ).toEqual({ ok: true, status: 'published', publishedAt: now });
  });

  it('publica ahora una entrada programada y descarta la fecha futura', () => {
    expect(
      decidePublication({
        action: 'publish',
        currentStatus: 'scheduled',
        currentPublishedAt: future,
        blockCount: 2,
        coverImage: cover,
        now,
      }),
    ).toEqual({ ok: true, status: 'published', publishedAt: now });
  });

  it('conserva la fecha original al republicar contenido ya publicado', () => {
    expect(
      decidePublication({
        action: 'publish',
        currentStatus: 'archived',
        currentPublishedAt: past,
        blockCount: 1,
        coverImage: cover,
        now,
      }),
    ).toEqual({ ok: true, status: 'published', publishedAt: past });
  });

  it('programa solo con una fecha futura', () => {
    expect(
      decidePublication({
        action: 'schedule',
        currentStatus: 'draft',
        publishedAt: future,
        blockCount: 1,
        coverImage: cover,
        now,
      }),
    ).toEqual({ ok: true, status: 'scheduled', publishedAt: future });

    expect(
      decidePublication({
        action: 'schedule',
        currentStatus: 'draft',
        publishedAt: past,
        blockCount: 1,
        coverImage: cover,
        now,
      }),
    ).toEqual({ ok: false, reason: 'invalid_date' });

    expect(
      decidePublication({
        action: 'schedule',
        currentStatus: 'draft',
        blockCount: 1,
        coverImage: cover,
        now,
      }),
    ).toEqual({ ok: false, reason: 'invalid_date' });
  });

  it('no publica ni programa contenido vacío', () => {
    expect(
      decidePublication({
        action: 'publish',
        currentStatus: 'draft',
        blockCount: 0,
        now,
      }),
    ).toEqual({ ok: false, reason: 'empty_content' });

    expect(
      decidePublication({
        action: 'schedule',
        currentStatus: 'draft',
        publishedAt: future,
        blockCount: 0,
        now,
      }),
    ).toEqual({ ok: false, reason: 'empty_content' });
  });

  it('no publica ni programa sin una portada WebP', () => {
    expect(
      decidePublication({
        action: 'publish',
        currentStatus: 'draft',
        blockCount: 1,
        now,
      }),
    ).toEqual({ ok: false, reason: 'missing_cover' });

    expect(
      decidePublication({
        action: 'publish',
        currentStatus: 'draft',
        blockCount: 1,
        coverImage: '/images/covers/epsilon.png',
        now,
      }),
    ).toEqual({ ok: false, reason: 'missing_cover' });

    expect(
      decidePublication({
        action: 'schedule',
        currentStatus: 'draft',
        publishedAt: future,
        blockCount: 1,
        coverImage: '/images/covers/epsilon.jpg',
        now,
      }),
    ).toEqual({ ok: false, reason: 'missing_cover' });

    expect(
      decidePublication({
        action: 'schedule',
        currentStatus: 'draft',
        publishedAt: future,
        blockCount: 1,
        coverImage: 'https://cdn.example.com/epsilon.webp',
        now,
      }),
    ).toEqual({ ok: true, status: 'scheduled', publishedAt: future });
  });

  it('permite despublicar o archivar sin exigir contenido', () => {
    expect(
      decidePublication({
        action: 'unpublish',
        currentStatus: 'published',
        currentPublishedAt: past,
        blockCount: 0,
        now,
      }),
    ).toEqual({ ok: true, status: 'draft', publishedAt: past });

    expect(
      decidePublication({
        action: 'archive',
        currentStatus: 'scheduled',
        currentPublishedAt: future,
        blockCount: 0,
        now,
      }),
    ).toEqual({ ok: true, status: 'archived', publishedAt: future });
  });

  it('restaura una entrada archivada como borrador', () => {
    expect(
      decidePublication({
        action: 'restore',
        currentStatus: 'archived',
        currentPublishedAt: past,
        blockCount: 1,
        now,
      }),
    ).toEqual({ ok: true, status: 'draft', publishedAt: past });
  });

  it('exige la ficha completa para publicar o programar un caso de estudio', () => {
    expect(
      decidePublication({
        action: 'publish',
        currentStatus: 'draft',
        blockCount: 1,
        coverImage: cover,
        postType: 'case_study',
        now,
      }),
    ).toEqual({ ok: false, reason: 'incomplete_case_study' });

    expect(
      decidePublication({
        action: 'schedule',
        currentStatus: 'draft',
        publishedAt: future,
        blockCount: 1,
        coverImage: cover,
        postType: 'case_study',
        caseStudy: { role: 'Tech lead', year: 2026, stack: [], outcomes: [], links: [] },
        now,
      }),
    ).toEqual({ ok: false, reason: 'incomplete_case_study' });

    expect(
      decidePublication({
        action: 'publish',
        currentStatus: 'draft',
        blockCount: 1,
        coverImage: cover,
        postType: 'case_study',
        caseStudy: { role: 'Tech lead', year: 2026, stack: ['Next.js'], outcomes: [], links: [] },
        now,
      }),
    ).toEqual({ ok: true, status: 'published', publishedAt: now });
  });

  it('rechaza combinaciones fuera del ciclo editorial', () => {
    expect(
      decidePublication({
        action: 'restore',
        currentStatus: 'draft',
        blockCount: 1,
        now,
      }),
    ).toEqual({ ok: false, reason: 'invalid_transition' });
  });
});

describe('conteo de bloques publicables', () => {
  it('cuenta los bloques que el renderizador público entiende', () => {
    expect(
      countRenderableBlocks(
        [
          { type: 'paragraph', spans: [{ text: 'Hola.' }] },
          { type: 'video', provider: 'youtube' },
          { type: 'heading', level: 2, spans: [{ text: 'Sección' }] },
        ],
        RICH_CONTENT_SCHEMA_VERSION,
      ),
    ).toBe(2);
  });

  it('deja en cero los cuerpos vacíos o solo con bloques desconocidos', () => {
    expect(countRenderableBlocks([], RICH_CONTENT_SCHEMA_VERSION)).toBe(0);
    expect(
      countRenderableBlocks(
        [{ type: 'video', provider: 'youtube' }],
        RICH_CONTENT_SCHEMA_VERSION,
      ),
    ).toBe(0);
  });

  it('traduce y cuenta el contenido v1', () => {
    expect(
      countRenderableBlocks(
        [{ type: 'paragraph', text: 'Un párrafo anterior.' }],
        LEGACY_CONTENT_SCHEMA_VERSION,
      ),
    ).toBe(1);
  });

  it('no cuenta versiones de esquema desconocidas', () => {
    expect(
      countRenderableBlocks([{ type: 'paragraph', text: 'Hola.' }], 99),
    ).toBe(0);
  });
});
