import { ObjectId, type ClientSession, type Db } from 'mongodb';
import { getCollections, type CommentDoc, type CommentStatus } from '@/db/collections';
import { COMMENT_MAX_DEPTH, COMMENT_ROOT_LIMIT } from './comment';

export interface CommentAuthor {
  id: string;
  displayName: string;
}

export interface PublicComment {
  id: string;
  postId: string;
  parentId?: string;
  depth: 0 | 1;
  body: string;
  status: CommentStatus;
  createdAt: Date;
  editedAt?: Date;
  author: CommentAuthor;
}

export interface CommentThread {
  root: PublicComment;
  replies: PublicComment[];
}

export interface CommentThreadList {
  threads: CommentThread[];
  total: number;
  truncated: boolean;
}

export interface CreateCommentInput {
  postId: ObjectId;
  authorId: ObjectId;
  parentId?: ObjectId;
  body: string;
  now?: Date;
}

export type CreateCommentResult =
  | { ok: true; comment: CommentDoc }
  | { ok: false; reason: 'parent_not_found' | 'parent_invalid' | 'depth_exceeded' };

function displayNameFor(account: { displayName: string; status: string } | undefined): string {
  return !account || account.status === 'deleted' ? 'Miembro' : account.displayName;
}

function toPublicComment(doc: CommentDoc, authors: Map<string, { displayName: string; status: string }>): PublicComment {
  const key = doc.authorId.toString();
  const account = authors.get(key);

  return {
    id: doc._id.toString(),
    postId: doc.postId.toString(),
    ...(doc.parentId ? { parentId: doc.parentId.toString() } : {}),
    depth: doc.depth,
    body: doc.status === 'deleted' ? '' : doc.body,
    status: doc.status,
    createdAt: doc.createdAt,
    ...(doc.editedAt ? { editedAt: doc.editedAt } : {}),
    author: {
      id: key,
      displayName: displayNameFor(account),
    },
  };
}

async function loadAuthors(
  db: Db,
  authorIds: ObjectId[],
): Promise<Map<string, { displayName: string; status: string }>> {
  if (authorIds.length === 0) {
    return new Map();
  }

  const { accounts } = getCollections(db);
  const documents = await accounts
    .find(
      { _id: { $in: [...new Map(authorIds.map((id) => [id.toString(), id])).values()] } },
      { projection: { displayName: 1, status: 1 } },
    )
    .toArray();

  return new Map(
    documents.map((account) => [
      account._id.toString(),
      { displayName: account.displayName, status: account.status },
    ]),
  );
}

/**
 * Devuelve las últimas raíces con todas sus respuestas visibles. Se cargan de
 * la más reciente a la más antigua y luego se invierten para leer en orden
 * cronológico, sin paginar respuestas por separado.
 */
export async function listCommentThreads(
  db: Db,
  postId: ObjectId,
  limit: number = COMMENT_ROOT_LIMIT,
): Promise<CommentThreadList> {
  const { comments } = getCollections(db);
  const visibleOrDeleted = { $in: ['visible', 'deleted'] as CommentStatus[] };
  const [rootDocuments, total] = await Promise.all([
    comments
      .find({ postId, depth: 0, status: visibleOrDeleted })
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .toArray(),
    comments.countDocuments({ postId, status: visibleOrDeleted }),
  ]);
  const truncated = rootDocuments.length > limit;
  const roots = rootDocuments.slice(0, limit).reverse();
  const rootIds = roots.map((root) => root._id);

  const replies =
    rootIds.length > 0
      ? await comments
          .find({
            postId,
            depth: 1,
            parentId: { $in: rootIds },
            status: visibleOrDeleted,
          })
          .sort({ createdAt: 1 })
          .toArray()
      : [];

  const authors = await loadAuthors(db, [
    ...roots.map((root) => root.authorId),
    ...replies.map((reply) => reply.authorId),
  ]);
  const repliesByParent = new Map<string, PublicComment[]>();

  for (const reply of replies) {
    const parentId = reply.parentId?.toString();

    if (!parentId) {
      continue;
    }

    const list = repliesByParent.get(parentId) ?? [];
    list.push(toPublicComment(reply, authors));
    repliesByParent.set(parentId, list);
  }

  return {
    threads: roots.map((root) => ({
      root: toPublicComment(root, authors),
      replies: repliesByParent.get(root._id.toString()) ?? [],
    })),
    total,
    truncated,
  };
}

export async function createComment(
  db: Db,
  input: CreateCommentInput,
): Promise<CreateCommentResult> {
  const { comments } = getCollections(db);
  const now = input.now ?? new Date();
  let parentId: ObjectId | undefined;

  if (input.parentId) {
    const parent = await comments.findOne({ _id: input.parentId });

    if (!parent || !parent.postId.equals(input.postId)) {
      return { ok: false, reason: 'parent_not_found' };
    }

    if (parent.status !== 'visible') {
      return { ok: false, reason: 'parent_invalid' };
    }

    if (parent.depth >= COMMENT_MAX_DEPTH) {
      return { ok: false, reason: 'depth_exceeded' };
    }

    parentId = parent._id;
  }

  const comment: CommentDoc = {
    _id: new ObjectId(),
    postId: input.postId,
    authorId: input.authorId,
    ...(parentId ? { parentId } : {}),
    depth: parentId ? 1 : 0,
    body: input.body,
    status: 'visible',
    createdAt: now,
    updatedAt: now,
  };

  await comments.insertOne(comment);
  return { ok: true, comment };
}

export async function editOwnComment(
  db: Db,
  commentId: ObjectId,
  authorId: ObjectId,
  body: string,
  now: Date = new Date(),
): Promise<CommentDoc | null> {
  const { comments } = getCollections(db);

  return comments.findOneAndUpdate(
    { _id: commentId, authorId, status: 'visible' },
    { $set: { body, editedAt: now, updatedAt: now } },
    { returnDocument: 'after' },
  );
}

export async function deleteOwnComment(
  db: Db,
  commentId: ObjectId,
  authorId: ObjectId,
  now: Date = new Date(),
): Promise<CommentDoc | null> {
  const { comments } = getCollections(db);

  return comments.findOneAndUpdate(
    { _id: commentId, authorId, status: { $in: ['visible', 'hidden'] } },
    {
      $set: {
        body: '',
        status: 'deleted',
        deletedAt: now,
        updatedAt: now,
      },
    },
    { returnDocument: 'after' },
  );
}

/**
 * Anonimiza todos los comentarios de una cuenta que se da de baja. Conserva el
 * documento y la posición en el hilo, pero vacía el cuerpo y las marcas de
 * edición o moderación para no dejar rastro de la identidad.
 */
export async function anonymizeCommentsByAuthor(
  db: Db,
  authorId: ObjectId,
  now: Date = new Date(),
  session?: ClientSession,
): Promise<number> {
  const { comments } = getCollections(db);
  const result = await comments.updateMany(
    { authorId },
    {
      $set: {
        body: '',
        status: 'deleted',
        deletedAt: now,
        updatedAt: now,
      },
      $unset: {
        editedAt: '',
        hiddenAt: '',
        moderatedBy: '',
        moderatedAt: '',
      },
    },
    session ? { session } : undefined,
  );

  return result.modifiedCount;
}

export type ModerationAction = 'hide' | 'unhide' | 'delete';

export async function moderateComment(
  db: Db,
  commentId: ObjectId,
  moderatorId: ObjectId,
  action: ModerationAction,
  now: Date = new Date(),
): Promise<CommentDoc | null> {
  const { comments } = getCollections(db);
  const moderation = { moderatedBy: moderatorId, moderatedAt: now, updatedAt: now };
  const filter =
    action === 'hide'
      ? { _id: commentId, status: 'visible' as const }
      : action === 'unhide'
        ? { _id: commentId, status: 'hidden' as const }
        : { _id: commentId, status: { $ne: 'deleted' as const } };

  const update =
    action === 'hide'
      ? { $set: { ...moderation, status: 'hidden' as const, hiddenAt: now } }
      : action === 'unhide'
        ? {
            $set: { ...moderation, status: 'visible' as const },
            $unset: { hiddenAt: '' as const },
          }
        : {
            $set: {
              ...moderation,
              status: 'deleted' as const,
              body: '',
              deletedAt: now,
            },
          };

  return comments.findOneAndUpdate(filter, update, { returnDocument: 'after' });
}

export interface AdminComment {
  id: string;
  postId: string;
  postTitle: string;
  postSlug: string;
  body: string;
  status: CommentStatus;
  depth: 0 | 1;
  parentId?: string;
  createdAt: Date;
  authorName: string;
  authorEmail?: string;
}

export type AdminCommentFilter = 'visible' | 'hidden' | 'deleted' | 'all';

export async function listAdminComments(
  db: Db,
  options: { status?: AdminCommentFilter; limit?: number } = {},
): Promise<AdminComment[]> {
  const { accounts, comments, posts } = getCollections(db);
  const status = options.status ?? 'visible';
  const documents = await comments
    .find(status === 'all' ? {} : { status })
    .sort({ createdAt: -1 })
    .limit(options.limit ?? 100)
    .toArray();

  const [accountDocuments, postDocuments] = await Promise.all([
    accounts
      .find(
        { _id: { $in: documents.map((comment) => comment.authorId) } },
        { projection: { displayName: 1, email: 1 } },
      )
      .toArray(),
    posts
      .find(
        { _id: { $in: documents.map((comment) => comment.postId) } },
        { projection: { title: 1, currentSlug: 1 } },
      )
      .toArray(),
  ]);

  const accountsById = new Map(
    accountDocuments.map((account) => [account._id.toString(), account]),
  );
  const postsById = new Map(postDocuments.map((post) => [post._id.toString(), post]));

  return documents.map((comment) => {
    const account = accountsById.get(comment.authorId.toString());
    const post = postsById.get(comment.postId.toString());

    return {
      id: comment._id.toString(),
      postId: comment.postId.toString(),
      postTitle: post?.title ?? 'Entrada eliminada',
      postSlug: post?.currentSlug ?? '',
      body: comment.body,
      status: comment.status,
      depth: comment.depth,
      ...(comment.parentId ? { parentId: comment.parentId.toString() } : {}),
      createdAt: comment.createdAt,
      authorName: account?.displayName ?? 'Miembro',
      ...(account?.email ? { authorEmail: account.email } : {}),
    };
  });
}
