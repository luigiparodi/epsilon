import { verify } from '@node-rs/argon2';
import type { Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { seedDatabase } from '@/db/seed';
import { parseRichContent } from '@/modules/content/rich-blocks';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-26T12:00:00.000Z');
const options = { adminEmail: 'Admin@Epsilon.test', adminPassword: 'dev-pass', now };

describeWithDatabase('seedDatabase', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
  });

  it('crea el administrador con hash Argon2id y sin guardar la contraseña', async () => {
    const result = await seedDatabase(db, options);
    expect(result.adminCreated).toBe(true);

    const admin = await db.collection('accounts').findOne({ role: 'admin' });

    expect(admin?.email).toBe('admin@epsilon.test');
    expect(admin?.emailKey).toBe('admin@epsilon.test');
    expect(admin?.passwordHash).not.toBe(options.adminPassword);
    expect(admin?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(await verify(admin?.passwordHash as string, options.adminPassword)).toBe(true);
    expect(admin?.mustChangePassword).toBe(true);
  });

  it('marca mustChangePassword en falso cuando la contraseña es lo bastante larga', async () => {
    await seedDatabase(db, { ...options, adminPassword: 'una-clave-larga-y-propia' });

    const admin = await db.collection('accounts').findOne({ role: 'admin' });
    expect(admin?.mustChangePassword).toBe(false);
  });

  it('crea ocho entradas con sus estados, etiquetas y serie', async () => {
    await seedDatabase(db, options);

    const posts = await db.collection('posts').find({}).sort({ currentSlug: 1 }).toArray();
    const statuses = Object.fromEntries(posts.map((post) => [post.currentSlug, post.status]));

    expect(posts).toHaveLength(8);
    expect(statuses).toEqual({
      'arquitectura-de-la-plataforma': 'scheduled',
      'bienvenida-a-epsilon': 'published',
      'borrador-de-ejemplo': 'draft',
      'construir-epsilon-el-descubrimiento': 'published',
      'construir-epsilon-el-problema': 'published',
      'construir-epsilon-lo-que-viene': 'published',
      'entrada-archivada': 'archived',
      'rediseno-del-panel-editorial': 'published',
    });

    const published = posts.find((post) => post.currentSlug === 'bienvenida-a-epsilon');
    const scheduled = posts.find((post) => post.currentSlug === 'arquitectura-de-la-plataforma');
    const draft = posts.find((post) => post.currentSlug === 'borrador-de-ejemplo');
    const caseStudy = posts.find((post) => post.currentSlug === 'rediseno-del-panel-editorial');

    expect(published?.publishedAt).toBeInstanceOf(Date);
    expect(published?.publishedAt?.getTime()).toBeLessThan(now.getTime());
    expect(published?.featured).toBe(true);
    expect(published?.contentSchemaVersion).toBe(2);
    expect(scheduled?.publishedAt?.getTime()).toBeGreaterThan(now.getTime());
    expect(scheduled?.featured).toBeUndefined();
    expect(scheduled?.contentSchemaVersion).toBe(1);
    expect(draft?.publishedAt).toBeUndefined();
    expect(caseStudy?.postType).toBe('case_study');
    expect(caseStudy?.caseStudy).toMatchObject({
      role: 'Diseño y desarrollo',
      year: 2026,
      stack: ['Next.js', 'TypeScript', 'MongoDB'],
    });

    const slugs = await db.collection('slugs').find({ kind: 'current' }).toArray();
    expect(slugs).toHaveLength(8);
  });

  it('asigna etiquetas canónicas y una serie publicada de tres partes', async () => {
    await seedDatabase(db, options);

    const posts = await db.collection('posts').find({}).toArray();
    for (const post of posts) {
      expect(Array.isArray(post.tags)).toBe(true);
      expect(post.tags.length).toBeGreaterThan(0);
      for (const tag of post.tags as Array<{ slug: string; label: string }>) {
        expect(tag.slug).toMatch(/^[a-z0-9-]+$/);
        expect(tag.label.length).toBeGreaterThan(0);
      }
      expect(typeof post.searchText).toBe('string');
      expect((post.searchText as string).length).toBeGreaterThan(0);
    }

    const parts = posts
      .filter((post) => (post.series as { slug?: string } | undefined)?.slug === 'construir-epsilon')
      .sort((a, b) => (a.series.order as number) - (b.series.order as number));

    expect(parts.map((part) => part.currentSlug)).toEqual([
      'construir-epsilon-el-problema',
      'borrador-de-ejemplo',
      'construir-epsilon-el-descubrimiento',
      'construir-epsilon-lo-que-viene',
    ]);
    expect(parts.map((part) => part.series.order)).toEqual([1, 2, 3, 4]);
    expect(new Set(parts.map((part) => part.series.title))).toEqual(new Set(['Construir Epsilon']));

    const publicParts = parts.filter((part) => part.status === 'published');
    expect(publicParts).toHaveLength(3);
    expect(parts.some((part) => part.status === 'draft')).toBe(true);
    expect(posts.some((post) => post.currentSlug === 'rediseno-del-panel-editorial')).toBe(true);
  });

  it('la entrada de bienvenida usa contenido enriquecido válido', async () => {
    await seedDatabase(db, options);

    const post = await db.collection('posts').findOne({ currentSlug: 'bienvenida-a-epsilon' });
    const parsed = parseRichContent(post?.content);

    expect(post?.contentSchemaVersion).toBe(2);
    expect(parsed.ok).toBe(true);

    if (parsed.ok) {
      const types = parsed.blocks.map((block) => block.type);

      expect(types).toEqual(
        expect.arrayContaining([
          'paragraph',
          'heading',
          'list',
          'code',
          'quote',
          'image',
          'callout',
        ]),
      );
    }
  });

  it('es idempotente y no duplica documentos', async () => {
    const first = await seedDatabase(db, options);
    expect(first.postsCreated).toHaveLength(8);

    const second = await seedDatabase(db, options);
    expect(second.adminCreated).toBe(false);
    expect(second.postsCreated).toEqual([]);

    expect(await db.collection('accounts').countDocuments()).toBe(1);
    expect(await db.collection('posts').countDocuments()).toBe(8);
    expect(await db.collection('slugs').countDocuments()).toBe(8);
  });

  it('no sobrescribe contenido editado', async () => {
    await seedDatabase(db, options);
    await db
      .collection('posts')
      .updateOne(
        { currentSlug: 'bienvenida-a-epsilon' },
        { $set: { title: 'Título editado', content: [{ type: 'paragraph', text: 'Mi edición.' }] } },
      );

    await seedDatabase(db, options);

    const post = await db.collection('posts').findOne({ currentSlug: 'bienvenida-a-epsilon' });
    expect(post?.title).toBe('Título editado');
    expect(post?.content).toEqual([{ type: 'paragraph', text: 'Mi edición.' }]);
  });

  it('migra la semilla anterior solo si el contenido sigue intacto', async () => {
    const legacyContent = [
      { type: 'paragraph', text: 'Epsilon es un blog personal sobre ingeniería de software y producto.' },
      { type: 'heading', level: 2, text: 'Qué vas a encontrar' },
      {
        type: 'paragraph',
        text: 'Análisis técnico, decisiones de arquitectura y notas de trabajo real.',
      },
    ];

    await seedDatabase(db, options);
    await db.collection('posts').updateOne(
      { currentSlug: 'bienvenida-a-epsilon' },
      { $set: { content: legacyContent, contentSchemaVersion: 1 } },
    );

    await seedDatabase(db, options);

    const migrated = await db
      .collection('posts')
      .findOne({ currentSlug: 'bienvenida-a-epsilon' });

    expect(migrated?.contentSchemaVersion).toBe(2);
    expect(JSON.stringify(migrated?.content)).toContain('ingeniería de software');
  });

  it('no migra un contenido anterior que fue editado', async () => {
    const legacyContent = [
      { type: 'paragraph', text: 'Epsilon es un blog personal sobre ingeniería de software y producto.' },
      { type: 'heading', level: 2, text: 'Qué vas a encontrar' },
      {
        type: 'paragraph',
        text: 'Análisis técnico, decisiones de arquitectura y notas de trabajo real.',
      },
    ];

    await seedDatabase(db, options);
    await db.collection('posts').updateOne(
      { currentSlug: 'bienvenida-a-epsilon' },
      {
        $set: {
          content: [...legacyContent, { type: 'paragraph', text: 'Un agregado propio.' }],
          contentSchemaVersion: 1,
        },
      },
    );

    await seedDatabase(db, options);

    const post = await db.collection('posts').findOne({ currentSlug: 'bienvenida-a-epsilon' });

    expect(post?.contentSchemaVersion).toBe(1);
    expect(JSON.stringify(post?.content)).toContain('Un agregado propio.');
  });
});
