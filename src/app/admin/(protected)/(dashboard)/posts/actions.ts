'use server';

import { ObjectId } from 'mongodb';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { requireAdmin } from '@/modules/auth/guard';
import {
  createPost,
  updatePostMetadata,
  type CreatePostResult,
  type UpdatePostMetadataResult,
} from '@/modules/content/admin-write';
import {
  validatePostMetadata,
  type PostMetadataState,
} from '@/modules/content/post-metadata';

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
  });
}

const DATABASE_ERROR =
  'No pudimos guardar la entrada. Intenta de nuevo en unos segundos.';

export async function createPostAction(
  _state: PostMetadataState | undefined,
  formData: FormData,
): Promise<PostMetadataState> {
  const validation = readMetadata(formData);

  if (!validation.ok) {
    return { fieldErrors: validation.fieldErrors };
  }

  const { account } = await requireAdmin();
  let result: CreatePostResult;

  try {
    result = await createPost(await getDb(), {
      authorId: account._id,
      metadata: validation.data,
    });
  } catch (error) {
    console.error('No se pudo crear la entrada.', error);
    return { formError: DATABASE_ERROR };
  }

  if (!result.ok) {
    return {
      fieldErrors: { slug: 'Ya existe una entrada con ese slug. Elige otro.' },
    };
  }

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
  let result: UpdatePostMetadataResult;

  try {
    result = await updatePostMetadata(await getDb(), {
      postId: new ObjectId(postId),
      metadata: validation.data,
    });
  } catch (error) {
    console.error('No se pudieron guardar los metadatos de la entrada.', error);
    return { formError: DATABASE_ERROR };
  }

  if (!result.ok) {
    if (result.reason === 'slug_taken') {
      return {
        fieldErrors: { slug: 'Ya existe una entrada con ese slug. Elige otro.' },
      };
    }

    if (result.reason === 'invalid_slug') {
      return {
        fieldErrors: { slug: result.message ?? 'El slug no es válido.' },
      };
    }

    return { formError: 'La entrada ya no existe.' };
  }

  redirect(`/admin/posts/${postId}/edit?guardada=1`);
}
