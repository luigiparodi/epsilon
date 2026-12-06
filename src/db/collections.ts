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
} as const;

export type AccountRole = 'admin' | 'member';
export type AccountStatus = 'active' | 'suspended' | 'deleted';
export type PostStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export type PostType = 'article' | 'case_study' | 'deep_dive';
export type SlugKind = 'current' | 'historical';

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

export interface Collections {
  accounts: Collection<AccountDoc>;
  sessions: Collection<SessionDoc>;
  posts: Collection<PostDoc>;
  slugs: Collection<SlugDoc>;
  loginAttempts: Collection<LoginAttemptDoc>;
}

export function getCollections(db: Db): Collections {
  return {
    accounts: db.collection<AccountDoc>(COLLECTIONS.accounts),
    sessions: db.collection<SessionDoc>(COLLECTIONS.sessions),
    posts: db.collection<PostDoc>(COLLECTIONS.posts),
    slugs: db.collection<SlugDoc>(COLLECTIONS.slugs),
    loginAttempts: db.collection<LoginAttemptDoc>(COLLECTIONS.loginAttempts),
  };
}
