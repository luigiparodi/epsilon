import { hash } from '@node-rs/argon2';
import type { Db, ObjectId } from 'mongodb';
import { getCollections, type PostStatus, type PostType } from './collections.ts';

export const HASH_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export interface SeedOptions {
  adminEmail: string;
  adminPassword: string;
  now?: Date;
}

export interface SeedResult {
  adminCreated: boolean;
  postsCreated: string[];
}

interface SeedPost {
  slug: string;
  title: string;
  excerpt: string;
  postType: PostType;
  status: PostStatus;
  publishedAtOffsetDays?: number;
  content: unknown[];
}

const paragraph = (text: string) => ({ type: 'paragraph', text });
const heading = (text: string) => ({ type: 'heading', level: 2, text });

const SEED_POSTS: readonly SeedPost[] = [
  {
    slug: 'bienvenida-a-epsilon',
    title: 'Bienvenida a Epsilon',
    excerpt: 'Qué es este sitio, qué vas a encontrar y por qué existe.',
    postType: 'article',
    status: 'published',
    publishedAtOffsetDays: -30,
    content: [
      paragraph('Epsilon es un blog personal sobre ingeniería de software y producto.'),
      heading('Qué vas a encontrar'),
      paragraph('Análisis técnico, decisiones de arquitectura y notas de trabajo real.'),
    ],
  },
  {
    slug: 'arquitectura-de-la-plataforma',
    title: 'Arquitectura de la plataforma',
    excerpt: 'El recorrido desde el contenido estructurado hasta el HTML que lees.',
    postType: 'deep_dive',
    status: 'scheduled',
    publishedAtOffsetDays: 2,
    content: [
      paragraph('Esta entrada se publica automáticamente cuando llega su fecha.'),
      paragraph('El contenido se guarda como bloques, no como HTML.'),
    ],
  },
  {
    slug: 'borrador-de-ejemplo',
    title: 'Borrador de ejemplo',
    excerpt: 'Una entrada sin publicar para probar el flujo editorial.',
    postType: 'article',
    status: 'draft',
    content: [paragraph('Este borrador no debe aparecer en las rutas públicas.')],
  },
  {
    slug: 'entrada-archivada',
    title: 'Entrada archivada',
    excerpt: 'Contenido retirado que conserva su URL histórica.',
    postType: 'case_study',
    status: 'archived',
    publishedAtOffsetDays: -90,
    content: [paragraph('Una entrada archivada se conserva pero no se lista.')],
  },
];

function offsetFrom(now: Date, days: number): Date {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1_000);
}

async function ensureAdmin(
  db: Db,
  options: SeedOptions,
  now: Date,
): Promise<{ id: ObjectId; created: boolean }> {
  const { accounts } = getCollections(db);
  const email = options.adminEmail.trim().toLowerCase();
  const existing = await accounts.findOne({ emailKey: email });

  if (existing) {
    return { id: existing._id, created: false };
  }

  const passwordHash = await hash(options.adminPassword, HASH_OPTIONS);

  await accounts.updateOne(
    { emailKey: email },
    {
      $setOnInsert: {
        email,
        emailKey: email,
        passwordHash,
        role: 'admin',
        status: 'active',
        displayName: 'Luigi Parodi',
        // Una contraseña corta se considera inicial: se exige cambiarla al entrar.
        mustChangePassword: options.adminPassword.length < 12,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true },
  );

  const created = await accounts.findOne({ emailKey: email });

  if (!created) {
    throw new Error(`No se pudo crear la cuenta administradora ${email}.`);
  }

  return { id: created._id, created: true };
}

/**
 * Semilla idempotente: usa `$setOnInsert` por `emailKey` y `currentSlug` para no
 * sobrescribir contenido editado. Se puede ejecutar en cada entorno sin duplicar.
 */
export async function seedDatabase(db: Db, options: SeedOptions): Promise<SeedResult> {
  const { posts, slugs } = getCollections(db);
  const now = options.now ?? new Date();
  const admin = await ensureAdmin(db, options, now);
  const postsCreated: string[] = [];

  for (const seedPost of SEED_POSTS) {
    const publishedAt =
      seedPost.publishedAtOffsetDays === undefined
        ? undefined
        : offsetFrom(now, seedPost.publishedAtOffsetDays);

    const document = {
      authorId: admin.id,
      currentSlug: seedPost.slug,
      title: seedPost.title,
      excerpt: seedPost.excerpt,
      postType: seedPost.postType,
      status: seedPost.status,
      content: seedPost.content,
      contentSchemaVersion: 1,
      ...(publishedAt ? { publishedAt } : {}),
      createdAt: now,
      updatedAt: now,
    };

    const result = await posts.updateOne(
      { currentSlug: seedPost.slug },
      { $setOnInsert: document },
      { upsert: true },
    );

    const post = await posts.findOne({ currentSlug: seedPost.slug });

    if (!post) {
      throw new Error(`No se pudo crear la entrada ${seedPost.slug}.`);
    }

    await slugs.updateOne(
      { slug: seedPost.slug },
      { $setOnInsert: { slug: seedPost.slug, postId: post._id, kind: 'current', createdAt: now } },
      { upsert: true },
    );

    if (result.upsertedCount > 0) {
      postsCreated.push(seedPost.slug);
    }
  }

  return { adminCreated: admin.created, postsCreated };
}
