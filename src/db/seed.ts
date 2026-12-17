import { hash } from '@node-rs/argon2';
import type { Db, ObjectId } from 'mongodb';
import {
  LEGACY_CONTENT_SCHEMA_VERSION,
} from '../modules/content/blocks.ts';
import { RICH_CONTENT_SCHEMA_VERSION } from '../modules/content/rich-blocks.ts';
import { buildSearchText } from '../modules/content/search-text.ts';
import { normalizeSlug } from '../modules/content/slug.ts';
import {
  getCollections,
  type CaseStudyMetadata,
  type PostSeries,
  type PostStatus,
  type PostTag,
  type PostType,
} from './collections.ts';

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
  /** Portada WebP incluida en `public/images/covers`. */
  coverImage: string;
  featured?: boolean;
  caseStudy?: CaseStudyMetadata;
  /** Etiquetas visibles; el slug es la identidad estable. */
  tags?: PostTag[];
  /** Serie de ejemplo, compartida por sus partes con orden único. */
  series?: PostSeries;
  publishedAtOffsetDays?: number;
  contentSchemaVersion?: number;
  content: unknown[];
}

function seedTag(label: string): PostTag {
  return { slug: normalizeSlug(label), label };
}

const SERIES: PostSeries = {
  slug: 'construir-epsilon',
  title: 'Construir Epsilon',
  order: 1,
};

function seriesPart(order: number): PostSeries {
  return { ...SERIES, order };
}

const paragraph = (text: string) => ({ type: 'paragraph', text });
const heading = (text: string) => ({ type: 'heading', level: 2, text });

/**
 * Contenido de la semilla anterior para la entrada de bienvenida. Solo se usa
 * para actualizar documentos que siguen intactos desde la primera siembra; si
 * el contenido cambió, la migración no lo toca.
 */
const LEGACY_WELCOME_CONTENT = [
  paragraph('Epsilon es un blog personal sobre ingeniería de software y producto.'),
  heading('Qué vas a encontrar'),
  paragraph('Análisis técnico, decisiones de arquitectura y notas de trabajo real.'),
];

const WELCOME_CONTENT = [
  {
    type: 'paragraph',
    spans: [
      { text: 'Epsilon es un blog personal sobre ' },
      { text: 'ingeniería de software', marks: ['bold'] },
      { text: ' y ' },
      { text: 'producto', marks: ['italic'] },
      {
        text: '. Escribo lo que aprendo construyendo cosas reales, sin humo y sin atajos que después se pagan caros.',
      },
    ],
  },
  {
    type: 'paragraph',
    spans: [
      { text: 'Este sitio guarda el contenido como ' },
      { text: 'bloques JSON', marks: ['code'] },
      { text: ', no como HTML, y lo explica con más detalle en ' },
      { text: 'la sección de escritos', href: '/#escritos' },
      { text: '.' },
    ],
  },
  { type: 'heading', level: 2, spans: [{ text: 'Qué vas a encontrar' }] },
  {
    type: 'paragraph',
    spans: [{ text: 'Tres tipos de escritos, todos con el mismo cuidado:' }],
  },
  {
    type: 'list',
    ordered: false,
    items: [
      {
        spans: [
          { text: 'Artículos', marks: ['bold'] },
          { text: ' sobre decisiones técnicas y sus consecuencias.' },
        ],
      },
      {
        spans: [
          { text: 'Análisis profundos', marks: ['bold'] },
          { text: ' de arquitectura, desde el problema hasta el costo.' },
        ],
        children: [
          {
            type: 'list',
            ordered: true,
            items: [
              { spans: [{ text: 'Contexto y restricciones.' }] },
              { spans: [{ text: 'Decisión y alternativas descartadas.' }] },
              { spans: [{ text: 'Qué cambiaría con el tiempo.' }] },
            ],
          },
        ],
      },
      {
        spans: [
          { text: 'Casos de estudio', marks: ['bold'] },
          { text: ' con resultados medibles.' },
        ],
      },
    ],
  },
  { type: 'heading', level: 2, spans: [{ text: 'Cómo está hecho' }] },
  {
    type: 'paragraph',
    spans: [
      { text: 'El contenido se valida en el servidor y el código se resalta ' },
      { text: 'antes de enviar la página', marks: ['bold'] },
      { text: '. La página pública solo recibe HTML, ' },
      { text: 'JavaScript del editor', marks: ['strike'] },
      { text: '.' },
    ],
  },
  {
    type: 'code',
    language: 'ts',
    filename: 'src/modules/content/slug.ts',
    highlightLines: [2, 3],
    code: [
      'export function normalizeSlug(input: string): string {',
      '  return input',
      "    .normalize('NFKD')",
      "    .replace(/[^a-z0-9]+/g, '-')",
      "    .replace(/^-+|-+$/g, '');",
      '}',
    ].join('\n'),
  },
  {
    type: 'quote',
    spans: [
      {
        text: 'La mejor arquitectura es la que permite cambiar de opinión sin reescribirlo todo.',
      },
    ],
    citation: 'Nota de trabajo',
  },
  { type: 'heading', level: 3, spans: [{ text: 'Los bloques también se ven' }] },
  {
    type: 'image',
    src: '/images/arquitectura.svg',
    alt: 'Diagrama de bloques de contenido que se transforman en HTML',
    width: 1200,
    height: 720,
    caption: 'Del JSON validado al HTML estático, sin HTML guardado en la base.',
  },
  {
    type: 'callout',
    variant: 'warning',
    title: [{ text: 'Contenido estructurado' }],
    spans: [
      {
        text: 'Nunca se guarda HTML generado por el editor. Si un bloque no se entiende, se conserva y se omite al renderizar.',
      },
    ],
  },
  {
    type: 'callout',
    variant: 'tip',
    title: [{ text: 'Rendimiento' }],
    spans: [
      {
        text: 'El resaltado de código ocurre en el servidor; la página pública no carga el editor ni su JavaScript.',
      },
    ],
  },
  {
    type: 'paragraph',
    spans: [
      { text: 'Si quieres ver esto en marcha, vuelve pronto: el siguiente escrito entra en profundidad en los ' },
      { text: 'slugs', marks: ['bold'] },
      { text: ' y las redirecciones.' },
    ],
  },
] satisfies unknown[];

const CASE_STUDY_CONTENT = [
  {
    type: 'paragraph',
    spans: [
      { text: 'El panel editorial nació como un formulario que guardaba ' },
      { text: 'HTML', marks: ['code'] },
      { text: ' y dependía de que nadie se equivocara. La primera edición real demostró lo contrario.' },
    ],
  },
  { type: 'heading', level: 2, spans: [{ text: 'El problema' }] },
  {
    type: 'paragraph',
    spans: [
      {
        text: 'Cada cambio de formato obligaba a migrar documentos a mano. Los errores aparecían en la página pública, no en el editor, y corregirlos costaba más que escribirlos.',
      },
    ],
  },
  {
    type: 'list',
    ordered: false,
    items: [
      { spans: [{ text: 'Contenido sin validar antes de guardar.' }] },
      { spans: [{ text: 'Estilos mezclados con el texto.' }] },
      { spans: [{ text: 'Publicación sin comprobar portada ni cuerpo.' }] },
    ],
  },
  { type: 'heading', level: 2, spans: [{ text: 'La decisión' }] },
  {
    type: 'paragraph',
    spans: [
      { text: 'El contenido pasó a ser un documento de ' },
      { text: 'bloques JSON versionados', marks: ['bold'] },
      { text: '. El editor y la página pública comparten el mismo esquema, y el servidor vuelve a validar cada escritura.' },
    ],
  },
  {
    type: 'callout',
    variant: 'note',
    title: [{ text: 'Resultado' }],
    spans: [
      {
        text: 'Publicar dejó de ser un acto de fe: si el contenido no cumple el esquema, la transición editorial se bloquea antes de tocar la base.',
      },
    ],
  },
  {
    type: 'paragraph',
    spans: [
      { text: 'El siguiente paso fue separar el portafolio del archivo: los casos de estudio tienen su propia ruta, su ficha y su URL canónica.' },
    ],
  },
] satisfies unknown[];

const SERIES_PART_ONE_CONTENT = [
  {
    type: 'paragraph',
    spans: [
      { text: 'Epsilon empezó como una libreta de decisiones y una necesidad sencilla: tener un ' },
      { text: 'archivo propio', marks: ['bold'] },
      { text: ' que no dependiera de una plataforma ajena.' },
    ],
  },
  {
    type: 'paragraph',
    spans: [
      {
        text: 'Esta serie cuenta cómo se construyó la arquitectura, la taxonomía y la búsqueda en tres entregas.',
      },
    ],
  },
] satisfies unknown[];

const SERIES_PART_TWO_CONTENT = [
  {
    type: 'paragraph',
    spans: [
      { text: 'Con el archivo en marcha, el siguiente problema fue ' },
      { text: 'encontrar', marks: ['bold'] },
      { text: ' lo que ya estaba publicado.' },
    ],
  },
  {
    type: 'paragraph',
    spans: [
      {
        text: 'El descubrimiento llegó con etiquetas normalizadas, series con orden único y una búsqueda en el servidor sobre MongoDB.',
      },
    ],
  },
  {
    type: 'callout',
    variant: 'note',
    title: [{ text: 'Taxonomía viva' }],
    spans: [
      {
        text: 'Las etiquetas se derivan de las entradas: una etiqueta solo existe si alguna entrada visible la usa.',
      },
    ],
  },
] satisfies unknown[];

const SERIES_PART_THREE_CONTENT = [
  {
    type: 'paragraph',
    spans: [
      { text: 'La siguiente etapa del proyecto amplía el ' },
      { text: 'descubrimiento', marks: ['bold'] },
      { text: ' sin añadir un motor externo ni duplicar la fuente de verdad.' },
    ],
  },
  {
    type: 'paragraph',
    spans: [
      {
        text: 'Por ahora basta con saber que cada decisión queda documentada y que las rutas públicas siguen siendo ligeras.',
      },
    ],
  },
] satisfies unknown[];

const SEED_POSTS: readonly SeedPost[] = [
  {
    slug: 'bienvenida-a-epsilon',
    title: 'Bienvenida a Epsilon',
    excerpt: 'Qué es este sitio, qué vas a encontrar y por qué existe.',
    postType: 'article',
    status: 'published',
    coverImage: '/images/covers/bienvenida-a-epsilon.webp',
    featured: true,
    tags: [seedTag('Producto'), seedTag('Arquitectura')],
    publishedAtOffsetDays: -30,
    contentSchemaVersion: RICH_CONTENT_SCHEMA_VERSION,
    content: WELCOME_CONTENT,
  },
  {
    slug: 'rediseno-del-panel-editorial',
    title: 'Rediseño del panel editorial',
    excerpt:
      'Cómo un editor frágil se convirtió en bloques validados y publicación sin sorpresas.',
    postType: 'case_study',
    status: 'published',
    coverImage: '/images/covers/arquitectura-de-la-plataforma.webp',
    tags: [seedTag('Arquitectura'), seedTag('Contenido'), seedTag('MongoDB')],
    publishedAtOffsetDays: -75,
    contentSchemaVersion: RICH_CONTENT_SCHEMA_VERSION,
    caseStudy: {
      role: 'Diseño y desarrollo',
      year: 2026,
      stack: ['Next.js', 'TypeScript', 'MongoDB'],
      outcomes: [
        { label: 'Publicación', value: 'Sin pasos manuales' },
        { label: 'Errores de contenido', value: '0 en producción' },
      ],
      links: [
        {
          label: 'Arquitectura',
          url: 'https://github.com/luigiparodi/epsilon/blob/main/docs/architecture.md',
          kind: 'writeup',
        },
      ],
    },
    content: CASE_STUDY_CONTENT,
  },
  {
    slug: 'arquitectura-de-la-plataforma',
    title: 'Arquitectura de la plataforma',
    excerpt: 'El recorrido desde el contenido estructurado hasta el HTML que lees.',
    postType: 'deep_dive',
    status: 'scheduled',
    coverImage: '/images/covers/arquitectura-de-la-plataforma.webp',
    tags: [seedTag('Arquitectura'), seedTag('Next.js')],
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
    coverImage: '/images/covers/borrador-de-ejemplo.webp',
    tags: [seedTag('Contenido'), seedTag('Borradores')],
    // Ocupa el orden 2 de la serie: las partes públicas no muestran su hueco.
    series: seriesPart(2),
    content: [paragraph('Este borrador no debe aparecer en las rutas públicas.')],
  },
  {
    slug: 'entrada-archivada',
    title: 'Entrada archivada',
    excerpt: 'Contenido retirado que conserva su URL histórica.',
    postType: 'case_study',
    status: 'archived',
    coverImage: '/images/covers/entrada-archivada.webp',
    tags: [seedTag('Arquitectura'), seedTag('Portafolio')],
    publishedAtOffsetDays: -90,
    content: [paragraph('Una entrada archivada se conserva pero no se lista.')],
  },
  {
    slug: 'construir-epsilon-el-problema',
    title: 'Construir Epsilon: el problema',
    excerpt: 'Por qué el proyecto necesitaba un archivo propio y decisiones documentadas.',
    postType: 'article',
    status: 'published',
    coverImage: '/images/covers/bienvenida-a-epsilon.webp',
    tags: [seedTag('Construir Epsilon'), seedTag('Arquitectura')],
    series: seriesPart(1),
    publishedAtOffsetDays: -52,
    contentSchemaVersion: RICH_CONTENT_SCHEMA_VERSION,
    content: SERIES_PART_ONE_CONTENT,
  },
  {
    slug: 'construir-epsilon-el-descubrimiento',
    title: 'Construir Epsilon: el descubrimiento',
    excerpt: 'Etiquetas, series y búsqueda para encontrar lo publicado sin salir del servidor.',
    postType: 'article',
    status: 'published',
    coverImage: '/images/covers/arquitectura-de-la-plataforma.webp',
    tags: [
      seedTag('Construir Epsilon'),
      seedTag('Descubrimiento'),
      seedTag('Arquitectura'),
    ],
    series: seriesPart(3),
    publishedAtOffsetDays: -51,
    contentSchemaVersion: RICH_CONTENT_SCHEMA_VERSION,
    content: SERIES_PART_TWO_CONTENT,
  },
  {
    slug: 'construir-epsilon-lo-que-viene',
    title: 'Construir Epsilon: lo que viene',
    excerpt: 'Las siguientes etapas del proyecto y lo que queda por documentar.',
    postType: 'article',
    status: 'published',
    coverImage: '/images/covers/epsilon.webp',
    tags: [seedTag('Construir Epsilon'), seedTag('Descubrimiento')],
    series: seriesPart(4),
    publishedAtOffsetDays: -50,
    contentSchemaVersion: RICH_CONTENT_SCHEMA_VERSION,
    content: SERIES_PART_THREE_CONTENT,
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
    const contentSchemaVersion = seedPost.contentSchemaVersion ?? LEGACY_CONTENT_SCHEMA_VERSION;
    const searchText = buildSearchText({
      content: seedPost.content,
      contentSchemaVersion,
    });

    const document = {
      authorId: admin.id,
      currentSlug: seedPost.slug,
      title: seedPost.title,
      excerpt: seedPost.excerpt,
      postType: seedPost.postType,
      status: seedPost.status,
      coverImage: seedPost.coverImage,
      ...(seedPost.featured ? { featured: true } : {}),
      ...(seedPost.caseStudy ? { caseStudy: seedPost.caseStudy } : {}),
      ...(seedPost.tags && seedPost.tags.length > 0 ? { tags: seedPost.tags } : {}),
      ...(seedPost.series ? { series: seedPost.series } : {}),
      content: seedPost.content,
      contentSchemaVersion,
      searchText,
      ...(publishedAt ? { publishedAt } : {}),
      createdAt: now,
      updatedAt: now,
    };

    const result = await posts.updateOne(
      { currentSlug: seedPost.slug },
      { $setOnInsert: document },
      { upsert: true },
    );

    // Las entradas sembradas antes de exigir portada se completan sin tocar la
    // portada que el editor ya haya elegido a mano.
    await posts.updateOne(
      { currentSlug: seedPost.slug, coverImage: { $exists: false } },
      { $set: { coverImage: seedPost.coverImage } },
    );

    // Migra la semilla anterior solo si el contenido sigue exactamente igual.
    // Si hubo una edición, el filtro no coincide y no se sobreescribe nada.
    if (contentSchemaVersion === RICH_CONTENT_SCHEMA_VERSION) {
      const previousContent = seedPost.slug === 'bienvenida-a-epsilon' ? LEGACY_WELCOME_CONTENT : [];

      if (previousContent.length > 0) {
        await posts.updateOne(
          {
            currentSlug: seedPost.slug,
            contentSchemaVersion: LEGACY_CONTENT_SCHEMA_VERSION,
            content: previousContent,
          },
          {
            $set: {
              content: seedPost.content,
              contentSchemaVersion,
              searchText,
              updatedAt: now,
            },
          },
        );
      }
    }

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
