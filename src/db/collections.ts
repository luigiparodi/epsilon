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
  comments: 'comments',
  rateLimits: 'rateLimits',
} as const;

export type AccountRole = 'admin' | 'member';
export type AccountStatus = 'active' | 'suspended' | 'deleted';
export type PostStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export type PostType = 'article' | 'case_study' | 'deep_dive';
export type SlugKind = 'current' | 'historical';
export type AccountTokenPurpose = 'email_verification';
export type CommentStatus = 'visible' | 'hidden' | 'deleted';

export interface AccountDoc {
  _id: ObjectId;
  email: string;
  /** Presente solo mientras la cuenta no esté eliminada. */
  emailKey?: string;
  passwordHash: string;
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
  createdAt: Date;
  expiresAt: Date;
  consumedAt?: Date;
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
    comments: db.collection<CommentDoc>(COLLECTIONS.comments),
    rateLimits: db.collection<RateLimitDoc>(COLLECTIONS.rateLimits),
  };
}
