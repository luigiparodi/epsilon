'use server';

import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { getCollections } from '@/db/collections';
import { getDb } from '@/db/client';
import { requireAdmin } from '@/modules/auth/guard';
import { moderateComment, type ModerationAction } from '@/modules/comments/repository';

const OBJECT_ID = /^[0-9a-f]{24}$/;
const ACTIONS: readonly ModerationAction[] = ['hide', 'unhide', 'delete'];

function parseAction(value: FormDataEntryValue | null): ModerationAction | null {
  return typeof value === 'string' && ACTIONS.includes(value as ModerationAction)
    ? (value as ModerationAction)
    : null;
}

export async function moderateCommentAction(formData: FormData): Promise<void> {
  const { account } = await requireAdmin();
  const rawId = formData.get('commentId');
  const commentId =
    typeof rawId === 'string' && OBJECT_ID.test(rawId) ? new ObjectId(rawId) : null;
  const action = parseAction(formData.get('action'));

  if (!commentId || !action) {
    return;
  }

  const db = await getDb();
  const comment = await moderateComment(db, commentId, account._id, action);

  if (!comment) {
    return;
  }

  const { posts } = getCollections(db);
  const post = await posts.findOne({ _id: comment.postId }, { projection: { currentSlug: 1 } });

  revalidatePath('/admin/comments');
  if (post?.currentSlug) {
    revalidatePath(`/blog/${post.currentSlug}`);
  }
}
