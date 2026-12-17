'use server';

import { ObjectId, type Db } from 'mongodb';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { getSiteUrl } from '@/lib/site';
import { requireAdmin } from '@/modules/auth/guard';
import {
  changePostStatus,
  createPost,
  deleteDraftPost,
  setFeaturedPost,
  updatePostContent,
  updatePostMetadata,
  type ChangePostStatusResult,
  type CreatePostResult,
  type DeleteDraftResult,
  type SetFeaturedPostResult,
  type UpdatePostContentResult,
  type UpdatePostMetadataResult,
} from '@/modules/content/admin-write';
import type { ContentEditorState } from '@/modules/content/editor';
import {
  validatePostMetadata,
  type PostMetadataState,
} from '@/modules/content/post-metadata';
import {
  createPreviewLink,
  revokePreviewToken,
  type PreviewLinkState,
} from '@/modules/content/preview';
import type { PublicationAction } from '@/modules/content/publication';
import { revalidatePublicContent } from '@/modules/content/revalidation';
import { findSlugOwner } from '@/modules/content/slugs';

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function readMetadata(formData: FormData) {
  return validatePostMetadata({
    title: field(formData, 'title'),
    excerpt: field(formData, 'excerpt'),
    postType: field(formData, 'postType'),
    slug: field(formData, 'slug'),
    coverImage: field(formData, 'coverImage'),
    caseStudy: field(formData, 'caseStudy'),
    tags: field(formData, 'tags'),
    series: field(formData, 'series'),
  });
}

const DATABASE_ERROR =
  'No pudimos guardar la entrada. Intenta de nuevo en unos segundos.';

const SERIES_ORDER_ERROR =
  'Ese número de parte ya está ocupado en la serie. Elige otro.';

/** Explica el conflicto y enlaza a la entrada que ya posee el slug. */
async function slugConflictState(db: Db, slug: string): Promise<PostMetadataState> {
  const owner = await findSlugOwner(db, slug);

  return {
    fieldErrors: { slug: 'Ese slug ya está en uso.' },
    ...(owner ? { slugConflict: { id: owner.id, title: owner.title } } : {}),
  };
}

export async function createPostAction(
  _state: PostMetadataState | undefined,
  formData: FormData,
): Promise<PostMetadataState> {
  const validation = readMetadata(formData);

  if (!validation.ok) {
    return { fieldErrors: validation.fieldErrors };
  }

  const { account } = await requireAdmin();
  const db = await getDb();
  let result: CreatePostResult;

  try {
    result = await createPost(db, {
      authorId: account._id,
      metadata: validation.data,
    });
  } catch (error) {
    console.error('No se pudo crear la entrada.', error);
    return { formError: DATABASE_ERROR };
  }

  if (!result.ok) {
    if (result.reason === 'series_order_taken') {
      return { fieldErrors: { series: SERIES_ORDER_ERROR } };
    }

    return slugConflictState(db, validation.data.slug);
  }

  revalidatePublicContent();
  redirect(`/admin/posts/${result.id}/edit?creada=1`);
}

export async function updatePostMetadataAction(
  postId: string,
  _state: PostMetadataState | undefined,
  formData: FormData,
): Promise<PostMetadataState> {
  if (!ObjectId.isValid(postId)) {
    return { formError: 'La entrada ya no existe.' };
  }

  const validation = readMetadata(formData);

  if (!validation.ok) {
    return { fieldErrors: validation.fieldErrors };
  }

  await requireAdmin();
  const db = await getDb();
  let result: UpdatePostMetadataResult;

  try {
    result = await updatePostMetadata(db, {
      postId: new ObjectId(postId),
      metadata: validation.data,
    });
  } catch (error) {
    console.error('No se pudieron guardar los metadatos de la entrada.', error);
    return { formError: DATABASE_ERROR };
  }

  if (!result.ok) {
    if (result.reason === 'slug_taken') {
      return slugConflictState(db, validation.data.slug);
    }

    if (result.reason === 'invalid_slug') {
      return {
        fieldErrors: { slug: result.message ?? 'El slug no es válido.' },
      };
    }

    if (result.reason === 'series_order_taken') {
      return { fieldErrors: { series: SERIES_ORDER_ERROR } };
    }

    return { formError: 'La entrada ya no existe.' };
  }

  revalidatePublicContent();
  redirect(`/admin/posts/${postId}/edit?guardada=1`);
}

export async function updatePostContentAction(
  postId: string,
  _state: ContentEditorState | undefined,
  formData: FormData,
): Promise<ContentEditorState> {
  if (!ObjectId.isValid(postId)) {
    return { formError: 'La entrada ya no existe.' };
  }

  let content: unknown;

  try {
    content = JSON.parse(field(formData, 'content'));
  } catch {
    return { formError: 'El contenido no se pudo leer. Recarga la página e inténtalo de nuevo.' };
  }

  await requireAdmin();
  let result: UpdatePostContentResult;

  try {
    result = await updatePostContent(await getDb(), {
      postId: new ObjectId(postId),
      content,
    });
  } catch (error) {
    console.error('No se pudo guardar el contenido de la entrada.', error);
    return { formError: DATABASE_ERROR };
  }

  if (!result.ok) {
    return {
      formError:
        result.reason === 'not_found'
          ? 'La entrada ya no existe.'
          : `El contenido no es válido: ${result.message}`,
    };
  }

  revalidatePublicContent();
  redirect(`/admin/posts/${postId}/edit?contenido=1`);
}

/**
 * Crea un enlace de vista previa y devuelve la URL en claro una sola vez. El
 * token nunca se guarda ni se registra en logs.
 */
export async function createPreviewLinkAction(postId: string): Promise<PreviewLinkState> {
  if (!ObjectId.isValid(postId)) {
    return { ok: false, error: 'La entrada ya no existe.' };
  }

  const { account } = await requireAdmin();

  try {
    const link = await createPreviewLink(await getDb(), {
      postId: new ObjectId(postId),
      createdBy: account._id,
    });

    if (!link) {
      return { ok: false, error: 'La entrada ya no existe.' };
    }

    return {
      ok: true,
      url: new URL(`/preview/${link.token}`, getSiteUrl()).toString(),
      expiresAt: link.expiresAt.toISOString(),
    };
  } catch (error) {
    console.error('No se pudo crear el enlace de vista previa.', error);
    return { ok: false, error: DATABASE_ERROR };
  }
}

export async function revokePreviewLinkAction(
  postId: string,
  formData: FormData,
): Promise<void> {
  const tokenId = field(formData, 'tokenId');

  if (!ObjectId.isValid(postId) || !ObjectId.isValid(tokenId)) {
    redirect('/admin/posts');
  }

  await requireAdmin();

  try {
    await revokePreviewToken(await getDb(), {
      postId: new ObjectId(postId),
      tokenId: new ObjectId(tokenId),
    });
  } catch (error) {
    console.error('No se pudo revocar el enlace de vista previa.', error);
    redirect(`/admin/posts/${postId}/edit?error=preview-base`);
  }

  redirect(`/admin/posts/${postId}/edit?preview=revocado`);
}

const PUBLICATION_SUCCESS: Record<PublicationAction, string> = {
  publish: 'publicada',
  unpublish: 'despublicada',
  schedule: 'programada',
  archive: 'archivada',
  restore: 'restaurada',
};

const PUBLICATION_ERROR: Record<
  Extract<ChangePostStatusResult, { ok: false }>['reason'],
  string
> = {
  not_found: 'no-existe',
  invalid_transition: 'transicion',
  empty_content: 'contenido',
  missing_cover: 'portada',
  incomplete_case_study: 'caso-estudio',
  invalid_date: 'fecha',
};

async function applyPublicationAction(
  postId: string,
  action: PublicationAction,
  publishedAt?: Date,
): Promise<never> {
  if (!ObjectId.isValid(postId)) {
    redirect('/admin/posts');
  }

  await requireAdmin();
  let result: ChangePostStatusResult;

  try {
    result = await changePostStatus(await getDb(), {
      postId: new ObjectId(postId),
      action,
      ...(publishedAt ? { publishedAt } : {}),
    });
  } catch (error) {
    console.error('No se pudo cambiar el estado de la entrada.', error);
    redirect(`/admin/posts/${postId}/edit?error=base`);
  }

  if (!result.ok) {
    redirect(`/admin/posts/${postId}/edit?error=${PUBLICATION_ERROR[result.reason]}`);
  }

  revalidatePublicContent();
  redirect(`/admin/posts/${postId}/edit?estado=${PUBLICATION_SUCCESS[action]}`);
}

export async function publishPostAction(postId: string): Promise<void> {
  return applyPublicationAction(postId, 'publish');
}

export async function unpublishPostAction(postId: string): Promise<void> {
  return applyPublicationAction(postId, 'unpublish');
}

export async function archivePostAction(postId: string): Promise<void> {
  return applyPublicationAction(postId, 'archive');
}

export async function restorePostAction(postId: string): Promise<void> {
  return applyPublicationAction(postId, 'restore');
}

export async function schedulePostAction(
  postId: string,
  formData: FormData,
): Promise<void> {
  const value = field(formData, 'publishedAt');
  const publishedAt = new Date(value);

  if (!value || Number.isNaN(publishedAt.getTime())) {
    redirect(`/admin/posts/${postId}/edit?error=fecha`);
  }

  return applyPublicationAction(postId, 'schedule', publishedAt);
}

export async function setFeaturedPostAction(
  postId: string,
  featured: boolean,
): Promise<void> {
  if (!ObjectId.isValid(postId)) {
    redirect('/admin/posts');
  }

  await requireAdmin();
  let result: SetFeaturedPostResult;

  try {
    result = await setFeaturedPost(await getDb(), {
      postId: new ObjectId(postId),
      featured,
    });
  } catch (error) {
    console.error('No se pudo cambiar la nota destacada.', error);
    redirect(`/admin/posts/${postId}/edit?error=portada-base`);
  }

  if (!result.ok) {
    redirect(
      `/admin/posts/${postId}/edit?error=${
        result.reason === 'not_visible' ? 'portada-visible' : 'no-existe'
      }`,
    );
  }

  revalidatePublicContent();
  redirect(`/admin/posts/${postId}/edit?portada=${result.featured ? 'destacada' : 'quitada'}`);
}

export async function deleteDraftPostAction(postId: string): Promise<void> {
  if (!ObjectId.isValid(postId)) {
    redirect('/admin/posts');
  }

  await requireAdmin();
  let result: DeleteDraftResult;

  try {
    result = await deleteDraftPost(await getDb(), {
      postId: new ObjectId(postId),
    });
  } catch (error) {
    console.error('No se pudo eliminar el borrador.', error);
    redirect(`/admin/posts/${postId}/edit?error=base`);
  }

  if (!result.ok) {
    redirect(
      `/admin/posts/${postId}/edit?error=${result.reason === 'not_draft' ? 'estado' : 'no-existe'}`,
    );
  }

  revalidatePublicContent();
  redirect(`/admin/posts?eliminada=${encodeURIComponent(result.slug)}`);
}
