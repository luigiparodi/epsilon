import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { getCollections, type PostDoc } from '@/db/collections';
import { ensureIndexes } from '@/db/indexes';
import {
  findRelatedPosts,
  findSeriesArchive,
  findTagArchive,
  listSeriesOptions,
  listTagSuggestions,
  listVisibleTaxonomyEntries,
  searchVisiblePosts,
} from '@/modules/content/repository';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-12-17T12:00:00.000Z');
const past = new Date('2026-12-01T00:00:00.000Z');
const future = new Date('2027-01-01T00:00:00.000Z');

function post(overrides: Partial<PostDoc> & { slug: string }): PostDoc {
  const { slug, ...rest } = overrides;

  return {
    _id: new ObjectId(),
    authorId: new ObjectId(),
    currentSlug: slug,
    title: `Título ${slug}`,
    excerpt: `Resumen ${slug}`,
    postType: 'article',
    status: 'published',
    content: [],
    contentSchemaVersion: 2,
    publishedAt: past,
    createdAt: past,
    updatedAt: past,
    ...rest,
  };
}

describeWithDatabase('consultas de descubrimiento', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    await ensureIndexes(db);
  });

  it('lista solo entradas visibles de una etiqueta y pagina', async () => {
    const { posts } = getCollections(db);
    const diseno = [{ slug: 'diseno', label: 'Diseño' }];

    await posts.insertMany([
      post({ slug: 'visible-1', tags: diseno, publishedAt: new Date('2026-12-05T00:00:00.000Z') }),
      post({ slug: 'visible-2', tags: diseno, publishedAt: new Date('2026-12-04T00:00:00.000Z') }),
      post({ slug: 'borrador', status: 'draft', publishedAt: undefined, tags: diseno }),
      post({ slug: 'archivada', status: 'archived', tags: diseno }),
      post({ slug: 'futura', status: 'scheduled', publishedAt: future, tags: diseno }),
    ]);

    const first = await findTagArchive(db, 'diseno', { page: 1, pageSize: 1, now });
    const second = await findTagArchive(db, 'diseno', { page: 2, pageSize: 1, now });

    expect(first?.label).toBe('Diseño');
    expect(first?.posts.total).toBe(2);
    expect(first?.posts.totalPages).toBe(2);
    expect(first?.posts.items.map((item) => item.slug)).toEqual(['visible-1']);
    expect(second?.posts.items.map((item) => item.slug)).toEqual(['visible-2']);
  });

  it('no expone una etiqueta sin entradas visibles', async () => {
    const { posts } = getCollections(db);

    await posts.insertOne(
      post({
        slug: 'borrador',
        status: 'draft',
        publishedAt: undefined,
        tags: [{ slug: 'diseno', label: 'Diseño' }],
      }),
    );

    expect(await findTagArchive(db, 'diseno', { now })).toBeNull();
    expect(await findTagArchive(db, 'inexistente', { now })).toBeNull();
  });

  it('ordena las partes visibles de una serie y omite las no publicadas', async () => {
    const { posts } = getCollections(db);
    const series = (order: number) => ({
      slug: 'construir-epsilon',
      title: 'Construir Epsilon',
      order,
    });

    await posts.insertMany([
      post({ slug: 'parte-3', series: series(3) }),
      post({ slug: 'parte-1', series: series(1) }),
      post({
        slug: 'parte-2',
        status: 'draft',
        publishedAt: undefined,
        series: series(2),
      }),
      post({ slug: 'otra-serie', series: { slug: 'otra', title: 'Otra', order: 1 } }),
    ]);

    const archive = await findSeriesArchive(db, 'construir-epsilon', now);

    expect(archive?.title).toBe('Construir Epsilon');
    expect(archive?.parts.map((part) => part.slug)).toEqual(['parte-1', 'parte-3']);

    await resetTestDatabase(db);
    await ensureIndexes(db);
    await posts.insertOne(
      post({ slug: 'borrador', status: 'draft', publishedAt: undefined, series: series(1) }),
    );
    expect(await findSeriesArchive(db, 'construir-epsilon', now)).toBeNull();
  });

  it('calcula relacionados visibles sin incluir la entrada actual', async () => {
    const { posts } = getCollections(db);
    const current = post({
      slug: 'actual',
      tags: [
        { slug: 'diseno', label: 'Diseño' },
        { slug: 'mongodb', label: 'MongoDB' },
      ],
      series: { slug: 'construir-epsilon', title: 'Construir Epsilon', order: 1 },
    });

    await posts.insertMany([
      current,
      post({ slug: 'borrador-etiqueta', status: 'draft', publishedAt: undefined, tags: current.tags }),
      post({
        slug: 'archivada-serie',
        status: 'archived',
        series: { ...current.series!, order: 3 },
      }),
      post({ slug: 'futura', status: 'scheduled', publishedAt: future, tags: current.tags }),
      post({
        slug: 'misma-serie',
        publishedAt: new Date('2026-11-01T00:00:00.000Z'),
        series: { ...current.series!, order: 2 },
      }),
      post({
        slug: 'etiqueta',
        publishedAt: new Date('2026-11-02T00:00:00.000Z'),
        tags: [{ slug: 'diseno', label: 'Diseño' }],
      }),
      post({
        slug: 'reciente',
        publishedAt: new Date('2026-11-20T00:00:00.000Z'),
      }),
      post({
        slug: 'otro-tipo',
        postType: 'case_study',
        publishedAt: new Date('2026-11-25T00:00:00.000Z'),
      }),
    ]);

    const related = await findRelatedPosts(
      db,
      { id: current._id, postType: 'article', tags: current.tags, series: current.series },
      { now },
    );

    expect(related.map((item) => item.slug)).toEqual(['misma-serie', 'etiqueta', 'reciente']);
  });

  it('completa relacionados con recientes del mismo tipo si no hay coincidencias', async () => {
    const { posts } = getCollections(db);
    const current = post({ slug: 'actual', tags: [{ slug: 'unico', label: 'Único' }] });

    await posts.insertMany([
      current,
      post({ slug: 'reciente-1', publishedAt: new Date('2026-11-10T00:00:00.000Z') }),
      post({ slug: 'reciente-2', publishedAt: new Date('2026-11-09T00:00:00.000Z') }),
      post({ slug: 'caso', postType: 'case_study', publishedAt: new Date('2026-11-11T00:00:00.000Z') }),
      post({ slug: 'borrador', status: 'draft', publishedAt: undefined }),
    ]);

    const related = await findRelatedPosts(
      db,
      { id: current._id, postType: 'article', tags: current.tags },
      { now },
    );

    expect(related.map((item) => item.slug)).toEqual(['reciente-1', 'reciente-2']);
  });

  it('busca solo entradas visibles y no distingue diacríticos', async () => {
    const { posts } = getCollections(db);

    await posts.insertMany([
      post({
        slug: 'visible',
        title: 'Arquitectura',
        searchText: 'Contenido sobre descubrimiento y taxonomía editorial.',
      }),
      post({
        slug: 'borrador',
        status: 'draft',
        publishedAt: undefined,
        searchText: 'Contenido sobre descubrimiento y taxonomía editorial.',
      }),
      post({
        slug: 'archivada',
        status: 'archived',
        searchText: 'Contenido sobre descubrimiento y taxonomía editorial.',
      }),
      post({
        slug: 'futura',
        status: 'scheduled',
        publishedAt: future,
        searchText: 'Contenido sobre descubrimiento y taxonomía editorial.',
      }),
    ]);

    const result = await searchVisiblePosts(db, { query: 'descubrimiento', now });

    expect(result.total).toBe(1);
    expect(result.items.map((item) => item.slug)).toEqual(['visible']);

    const withoutAccents = await searchVisiblePosts(db, { query: 'taxonomia', now });
    expect(withoutAccents.items.map((item) => item.slug)).toEqual(['visible']);
  });

  it('suma la taxonomía visible al sitemap y omite la que no tiene entradas visibles', async () => {
    const { posts } = getCollections(db);

    await posts.insertMany([
      post({
        slug: 'visible',
        tags: [{ slug: 'diseno', label: 'Diseño' }],
        series: { slug: 'construir-epsilon', title: 'Construir Epsilon', order: 1 },
      }),
      post({
        slug: 'borrador',
        status: 'draft',
        publishedAt: undefined,
        tags: [{ slug: 'oculta', label: 'Oculta' }],
        series: { slug: 'serie-oculta', title: 'Serie oculta', order: 1 },
      }),
    ]);

    const taxonomy = await listVisibleTaxonomyEntries(db, now);

    expect(taxonomy.tags.map((tag) => tag.slug)).toEqual(['diseno']);
    expect(taxonomy.series.map((series) => series.slug)).toEqual(['construir-epsilon']);
  });

  it('ofrece sugerencias de etiquetas y series existentes al panel', async () => {
    const { posts } = getCollections(db);

    await posts.insertMany([
      post({
        slug: 'uno',
        tags: [
          { slug: 'diseno', label: 'Diseño' },
          { slug: 'mongodb', label: 'MongoDB' },
        ],
        series: { slug: 'construir-epsilon', title: 'Construir Epsilon', order: 1 },
      }),
      post({
        slug: 'dos',
        status: 'draft',
        publishedAt: undefined,
        tags: [{ slug: 'diseno', label: 'Diseño' }],
        series: { slug: 'construir-epsilon', title: 'Construir Epsilon', order: 2 },
      }),
    ]);

    const tags = await listTagSuggestions(db);
    const series = await listSeriesOptions(db);

    expect(tags[0]).toEqual({ slug: 'diseno', label: 'Diseño', count: 2 });
    expect(tags.map((tag) => tag.slug).sort()).toEqual(['diseno', 'mongodb']);
    expect(series).toEqual([{ slug: 'construir-epsilon', title: 'Construir Epsilon' }]);
  });
});
