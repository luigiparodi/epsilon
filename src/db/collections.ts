import type { Collection, Db, ObjectId } from 'mongodb';

/**
 * Nombres de colección. Se usan literales para que el runner de migraciones pueda
 * importar este módulo desde Node sin resolver alias de TypeScript.
 */
export const COLLECTIONS = {
  accounts: 'accounts',
  sessions: 'sessions',
  posts: 'posts',
  slugs: 'slugs',
  loginAttempts: 'loginAttempts',
  accountEvents: 'accountEvents',
  comments: 'comments',
  rateLimits: 'rateLimits',
  previewTokens: 'previewTokens',
} as const;

export type AccountRole = 'admin' | 'member';
export type AccountStatus = 'active' | 'suspended' | 'deleted';
export type PostStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export type PostType = 'article' | 'case_study' | 'deep_dive';
export type SlugKind = 'current' | 'historical';
export type CommentStatus = 'visible' | 'hidden' | 'deleted';

export type CaseStudyLinkKind = 'repo' | 'demo' | 'writeup' | 'other';

export interface CaseStudyOutcome {
  label: string;
  value: string;
}

export interface CaseStudyLink {
  label: string;
  url: string;
  kind: CaseStudyLinkKind;
}

/**
 * Etiqueta libre de una entrada. La identidad es el `slug`; `label` es la forma
 * canónica visible y se reutiliza cuando el slug ya existe.
 */
export interface PostTag {
  slug: string;
  label: string;
}

/**
 * Pertenencia a una serie. Una entrada tiene como máximo una serie y el orden
 * es un entero positivo único dentro de ella.
 */
export interface PostSeries {
  slug: string;
  title: string;
  order: number;
}

/**
 * Metadatos de portafolio. Un borrador puede guardarse incompleto; publicar
 * exige rol, año y al menos una tecnología.
 */
export interface CaseStudyMetadata {
  role?: string;
  year?: number;
  stack: string[];
  outcomes: CaseStudyOutcome[];
  links: CaseStudyLink[];
}

export interface AccountDoc {
  _id: ObjectId;
  /** Presente solo mientras la cuenta no esté eliminada. */
  email?: string;
  /** Presente solo mientras la cuenta no esté eliminada. */
  emailKey?: string;
  /** Presente solo mientras la cuenta no esté eliminada. */
  passwordHash?: string;
  role: AccountRole;
  status: AccountStatus;
  displayName: string;
  bio?: string;
  avatarUrl?: string;
  mustChangePassword: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface SessionDoc {
  _id: ObjectId;
  accountId: ObjectId;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
  lastUsedAt: Date;
  revokedAt?: Date;
  userAgent?: string;
  ipHash?: string;
}

export interface PostDoc {
  _id: ObjectId;
  authorId: ObjectId;
  currentSlug: string;
  title: string;
  excerpt: string;
  postType: PostType;
  status: PostStatus;
  /** Portada obligatoria para publicar; puede faltar en documentos antiguos. */
  coverImage?: string;
  /** Solo una entrada visible puede estar destacada en la portada. */
  featured?: boolean;
  /** Ficha de portafolio; solo tiene sentido con `postType: 'case_study'`. */
  caseStudy?: CaseStudyMetadata;
  /** Hasta ocho etiquetas libres; la identidad es el slug de cada una. */
  tags?: PostTag[];
  /** Serie opcional con orden explícito dentro de ella. */
  series?: PostSeries;
  /**
   * Cuerpo en texto plano derivado de los bloques. Solo alimenta el índice de
   * texto de MongoDB; nunca es fuente de verdad ni se renderiza.
   */
  searchText?: string;
  /** Bloques del dominio; el esquema discriminado llega en la fase 2. */
  content: unknown[];
  contentSchemaVersion: number;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface SlugDoc {
  _id: ObjectId;
  slug: string;
  postId: ObjectId;
  kind: SlugKind;
  createdAt: Date;
}

export interface LoginAttemptDoc {
  _id: ObjectId;
  key: string;
  windowStart: Date;
  count: number;
  expiresAt: Date;
}

export type AccountEventType =
  | 'registration'
  | 'login_failed'
  | 'password_changed'
  | 'sessions_revoked_others'
  | 'sessions_revoked_all'
  | 'account_deleted';

/** Evento de auditoría sin PII: nunca guarda correo, nombre, IP ni agente. */
export interface AccountEventDoc {
  _id: ObjectId;
  type: AccountEventType;
  /** Referencia pseudónima; puede faltar cuando la cuenta no existe. */
  accountId?: ObjectId;
  createdAt: Date;
}

/**
 * Los comentarios tienen un solo nivel de respuesta. La raíz no lleva
 * `parentId` y `depth` es 0; cada respuesta apunta a una raíz y usa `depth` 1.
 */
export interface CommentDoc {
  _id: ObjectId;
  postId: ObjectId;
  authorId: ObjectId;
  parentId?: ObjectId;
  depth: 0 | 1;
  body: string;
  status: CommentStatus;
  createdAt: Date;
  updatedAt: Date;
  editedAt?: Date;
  deletedAt?: Date;
  hiddenAt?: Date;
  /** Cuenta del administrador que aplicó la última moderación. */
  moderatedBy?: ObjectId;
  moderatedAt?: Date;
}

/**
 * Enlace de vista previa. El token en claro nunca se guarda: solo su SHA-256.
 * El TTL de `expiresAt` limpia los vencidos y `revokedAt` permite anularlos
 * antes de tiempo.
 */
export interface PreviewTokenDoc {
  _id: ObjectId;
  postId: ObjectId;
  createdBy: ObjectId;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt?: Date;
}

/** Ventana fija reutilizable para limitar comentarios y reenvíos. */
export interface RateLimitDoc {
  _id: ObjectId;
  key: string;
  windowStart: Date;
  count: number;
  expiresAt: Date;
}

export interface Collections {
  accounts: Collection<AccountDoc>;
  sessions: Collection<SessionDoc>;
  posts: Collection<PostDoc>;
  slugs: Collection<SlugDoc>;
  loginAttempts: Collection<LoginAttemptDoc>;
  accountEvents: Collection<AccountEventDoc>;
  comments: Collection<CommentDoc>;
  rateLimits: Collection<RateLimitDoc>;
  previewTokens: Collection<PreviewTokenDoc>;
}

export function getCollections(db: Db): Collections {
  return {
    accounts: db.collection<AccountDoc>(COLLECTIONS.accounts),
    sessions: db.collection<SessionDoc>(COLLECTIONS.sessions),
    posts: db.collection<PostDoc>(COLLECTIONS.posts),
    slugs: db.collection<SlugDoc>(COLLECTIONS.slugs),
    loginAttempts: db.collection<LoginAttemptDoc>(COLLECTIONS.loginAttempts),
    accountEvents: db.collection<AccountEventDoc>(COLLECTIONS.accountEvents),
    comments: db.collection<CommentDoc>(COLLECTIONS.comments),
    rateLimits: db.collection<RateLimitDoc>(COLLECTIONS.rateLimits),
    previewTokens: db.collection<PreviewTokenDoc>(COLLECTIONS.previewTokens),
  };
}
