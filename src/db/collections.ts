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
  accountTokens: 'accountTokens',
  accountEvents: 'accountEvents',
  comments: 'comments',
  rateLimits: 'rateLimits',
} as const;

export type AccountRole = 'admin' | 'member';
export type AccountStatus = 'active' | 'suspended' | 'deleted';
export type PostStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export type PostType = 'article' | 'case_study' | 'deep_dive';
export type SlugKind = 'current' | 'historical';
export type AccountTokenPurpose = 'email_verification' | 'password_reset' | 'email_change';
export type CommentStatus = 'visible' | 'hidden' | 'deleted';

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
  emailVerifiedAt?: Date;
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

export interface AccountTokenDoc {
  _id: ObjectId;
  accountId: ObjectId;
  purpose: AccountTokenPurpose;
  /** Solo se guarda el SHA-256; el token en claro viaja únicamente por correo. */
  tokenHash: string;
  /** Correo destino, solo en tokens de cambio de correo. */
  email?: string;
  /** Correo destino normalizado, solo en tokens de cambio de correo. */
  emailKey?: string;
  createdAt: Date;
  expiresAt: Date;
  consumedAt?: Date;
}

export type AccountEventType =
  | 'registration'
  | 'email_verified'
  | 'login_failed'
  | 'password_reset_requested'
  | 'password_reset_completed'
  | 'email_change_requested'
  | 'email_change_completed'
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
  accountTokens: Collection<AccountTokenDoc>;
  accountEvents: Collection<AccountEventDoc>;
  comments: Collection<CommentDoc>;
  rateLimits: Collection<RateLimitDoc>;
}

export function getCollections(db: Db): Collections {
  return {
    accounts: db.collection<AccountDoc>(COLLECTIONS.accounts),
    sessions: db.collection<SessionDoc>(COLLECTIONS.sessions),
    posts: db.collection<PostDoc>(COLLECTIONS.posts),
    slugs: db.collection<SlugDoc>(COLLECTIONS.slugs),
    loginAttempts: db.collection<LoginAttemptDoc>(COLLECTIONS.loginAttempts),
    accountTokens: db.collection<AccountTokenDoc>(COLLECTIONS.accountTokens),
    accountEvents: db.collection<AccountEventDoc>(COLLECTIONS.accountEvents),
    comments: db.collection<CommentDoc>(COLLECTIONS.comments),
    rateLimits: db.collection<RateLimitDoc>(COLLECTIONS.rateLimits),
  };
}
