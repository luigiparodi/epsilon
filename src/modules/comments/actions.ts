'use server';

import { createHash } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getDb } from '@/db/client';
import { getCollections } from '@/db/collections';
import { consumeRateLimit } from '@/lib/rate-limit';
import { getCurrentSession } from '@/modules/auth/guard';
import { requestOrigin } from '@/modules/auth/login';
import { isVisible } from '@/modules/content/repository';
import type { CommentActionState } from './action-state';
import { normalizeCommentBody } from './comment';
import {
  createComment,
  deleteOwnComment,
  editOwnComment,
} from './repository';
import { verifyTurnstile } from './turnstile';

const COMMENT_WINDOW_MS = 10 * 60 * 1_000;
const COMMENTS_PER_ACCOUNT = 10;
const COMMENTS_PER_ORIGIN = 30;
const OBJECT_ID = /^[0-9a-f]{24}$/;

function formField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function parseObjectId(value: string): ObjectId | null {
  return OBJECT_ID.test(value) ? new ObjectId(value) : null;
}

function originKey(origin: string): string {
  return `comment:origin:${createHash('sha256').update(origin).digest('hex')}`;
}

function rateLimitMessage(): string {
  return 'Hiciste varios comentarios seguidos. Espera unos minutos antes de volver a intentarlo.';
}

async function revalidateCommentPaths(slug: string | undefined): Promise<void> {
  if (slug) {
    revalidatePath(`/blog/${slug}`);
  }

  revalidatePath('/admin/comments');
}

/**
 * Crea un comentario o una respuesta. El formulario solo se muestra a cuentas
 * verificadas, pero la acción vuelve a comprobarlo todo en el servidor.
 */
export async function submitComment(
  _state: CommentActionState | undefined,
  formData: FormData,
): Promise<CommentActionState> {
  // Honeypot: un bot que completa el campo oculto recibe un éxito falso.
  if (formField(formData, 'website').trim() !== '') {
    return { ok: true };
  }

  const postId = parseObjectId(formField(formData, 'postId'));
  const rawParentId = formField(formData, 'parentId');
  const parentId = rawParentId ? parseObjectId(rawParentId) : undefined;
  const body = normalizeCommentBody(formField(formData, 'body'));

  if (!postId) {
    return { error: 'No pudimos identificar la entrada.' };
  }

  if (rawParentId && !parentId) {
    return { error: 'La respuesta no es válida.' };
  }

  if (!body.ok) {
    return { fieldError: body.message };
  }

  const session = await getCurrentSession();

  if (!session) {
    return { error: 'Inicia sesión para comentar.', authRequired: true };
  }

  const { account } = session;

  if (account.role !== 'admin' && !account.emailVerifiedAt) {
    return { error: 'Verifica tu correo antes de comentar.' };
  }

  const db = await getDb();
  const requestHeaders = await headers();
  const origin = requestOrigin(requestHeaders);
  const turnstile = await verifyTurnstile(
    formField(formData, 'cf-turnstile-response') || undefined,
    origin,
  );

  if (!turnstile.ok) {
    return {
      error: turnstile.configured
        ? 'No pudimos confirmar que no eres un robot. Intenta de nuevo.'
        : 'No pudimos validar el comentario. Intenta de nuevo.',
    };
  }

  const [accountLimit, originLimit] = await Promise.all([
    consumeRateLimit(db, {
      key: `comment:account:${account._id.toString()}`,
      windowMs: COMMENT_WINDOW_MS,
      max: COMMENTS_PER_ACCOUNT,
    }),
    consumeRateLimit(db, {
      key: originKey(origin),
      windowMs: COMMENT_WINDOW_MS,
      max: COMMENTS_PER_ORIGIN,
    }),
  ]);

  if (!accountLimit.allowed || !originLimit.allowed) {
    return { error: rateLimitMessage() };
  }

  const { posts } = getCollections(db);
  const post = await posts.findOne({ _id: postId });

  if (!post || !isVisible(post, new Date())) {
    return { error: 'Esta entrada ya no acepta comentarios.' };
  }

  const result = await createComment(db, {
    postId,
    authorId: account._id,
    ...(parentId ? { parentId } : {}),
    body: body.value,
  });

  if (!result.ok) {
    return {
      error:
        result.reason === 'depth_exceeded'
          ? 'Las respuestas solo admiten un nivel.'
          : 'El comentario al que respondes ya no está disponible.',
    };
  }

  await revalidateCommentPaths(post.currentSlug);
  return { ok: true };
}

export async function updateComment(
  _state: CommentActionState | undefined,
  formData: FormData,
): Promise<CommentActionState> {
  const commentId = parseObjectId(formField(formData, 'commentId'));
  const body = normalizeCommentBody(formField(formData, 'body'));

  if (!commentId) {
    return { error: 'No pudimos identificar el comentario.' };
  }

  if (!body.ok) {
    return { fieldError: body.message };
  }

  const session = await getCurrentSession();

  if (!session) {
    return { error: 'Inicia sesión para editar el comentario.', authRequired: true };
  }

  const db = await getDb();
  const comment = await editOwnComment(db, commentId, session.account._id, body.value);

  if (!comment) {
    return { error: 'No puedes editar este comentario.' };
  }

  const { posts } = getCollections(db);
  const post = await posts.findOne({ _id: comment.postId }, { projection: { currentSlug: 1 } });
  await revalidateCommentPaths(post?.currentSlug);

  return { ok: true };
}

export async function deleteComment(
  _state: CommentActionState | undefined,
  formData: FormData,
): Promise<CommentActionState> {
  const commentId = parseObjectId(formField(formData, 'commentId'));

  if (!commentId) {
    return { error: 'No pudimos identificar el comentario.' };
  }

  const session = await getCurrentSession();

  if (!session) {
    return { error: 'Inicia sesión para eliminar el comentario.', authRequired: true };
  }

  const db = await getDb();
  const comment = await deleteOwnComment(db, commentId, session.account._id);

  if (!comment) {
    return { error: 'No puedes eliminar este comentario.' };
  }

  const { posts } = getCollections(db);
  const post = await posts.findOne({ _id: comment.postId }, { projection: { currentSlug: 1 } });
  await revalidateCommentPaths(post?.currentSlug);

  return { ok: true };
}
