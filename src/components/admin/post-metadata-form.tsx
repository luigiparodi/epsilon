'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useActionState, useState } from 'react';
import { CaseStudyFields } from '@/components/admin/case-study-fields';
import { SeriesFields } from '@/components/admin/series-fields';
import { TagFields } from '@/components/admin/tag-fields';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { PostType } from '@/db/collections';
import {
  COVER_IMAGE_MAX_LENGTH,
  EXCERPT_MAX_LENGTH,
  POST_TYPE_LABELS as TYPE_LABELS,
  TITLE_MAX_LENGTH,
} from '@/modules/content/labels';
import type { PostMetadata, PostMetadataState } from '@/modules/content/post-metadata';
import type { SeriesOption, TagSuggestion } from '@/modules/content/repository';
import { MAX_SLUG_LENGTH, normalizeSlug } from '@/modules/content/slug';
import { isWebpImageSrc } from '@/modules/content/url-safety';

type FormAction = (
  state: PostMetadataState | undefined,
  formData: FormData,
) => Promise<PostMetadataState>;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <p id={id} className="text-xs text-danger">
      {message}
    </p>
  );
}

export function PostMetadataForm({
  mode,
  initial,
  action,
  tagSuggestions,
  seriesOptions,
}: {
  mode: 'create' | 'edit';
  initial: PostMetadata;
  action: FormAction;
  tagSuggestions: readonly TagSuggestion[];
  seriesOptions: readonly SeriesOption[];
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [title, setTitle] = useState(initial.title);
  const [excerpt, setExcerpt] = useState(initial.excerpt);
  const [postType, setPostType] = useState<PostType>(initial.postType);
  const [slug, setSlug] = useState(initial.slug);
  const [coverImage, setCoverImage] = useState(initial.coverImage);
  // En una entrada existente el slug no se regenera al cambiar el título: una
  // URL publicada solo cambia si el editor lo decide.
  const [slugEdited, setSlugEdited] = useState(mode === 'edit');

  const errors = state?.fieldErrors;
  const trimmedCover = coverImage.trim();
  const coverPreview = isWebpImageSrc(trimmedCover) ? trimmedCover : null;
  const section = postType === 'case_study' ? 'work' : 'blog';

  function handleTitleChange(value: string) {
    setTitle(value);

    if (mode === 'create' && !slugEdited) {
      setSlug(normalizeSlug(value).slice(0, MAX_SLUG_LENGTH));
    }
  }

  function handleSlugChange(value: string) {
    setSlug(value);
    setSlugEdited(value.trim().length > 0);
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-6 rounded-card bg-surface-raised p-6 shadow-card ring-1 ring-black/5 sm:p-8"
      noValidate
    >
      {state?.formError ? <Alert>{state.formError}</Alert> : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="title" className="text-sm font-medium">
          Título
        </label>
        <Input
          id="title"
          name="title"
          type="text"
          required
          maxLength={TITLE_MAX_LENGTH}
          value={title}
          onChange={(event) => handleTitleChange(event.target.value)}
          aria-invalid={errors?.title ? true : undefined}
          aria-describedby={errors?.title ? 'title-error' : undefined}
        />
        <FieldError id="title-error" message={errors?.title} />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-4">
          <label htmlFor="excerpt" className="text-sm font-medium">
            Resumen
          </label>
          <p className="text-xs text-muted tabular-nums">
            {excerpt.length}/{EXCERPT_MAX_LENGTH}
          </p>
        </div>
        <Textarea
          id="excerpt"
          name="excerpt"
          rows={3}
          required
          maxLength={EXCERPT_MAX_LENGTH}
          value={excerpt}
          onChange={(event) => setExcerpt(event.target.value)}
          aria-invalid={errors?.excerpt ? true : undefined}
          aria-describedby={errors?.excerpt ? 'excerpt-error' : undefined}
        />
        <p className="text-xs text-muted">
          Aparece en el listado del blog y en los metadatos para buscadores.
        </p>
        <FieldError id="excerpt-error" message={errors?.excerpt} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="postType" className="text-sm font-medium">
          Tipo de entrada
        </label>
        <Select
          id="postType"
          name="postType"
          value={postType}
          onChange={(event) => setPostType(event.target.value as PostType)}
          aria-invalid={errors?.postType ? true : undefined}
          aria-describedby={errors?.postType ? 'postType-error' : undefined}
        >
          {(Object.keys(TYPE_LABELS) as PostType[]).map((value) => (
            <option key={value} value={value}>
              {TYPE_LABELS[value]}
            </option>
          ))}
        </Select>
        <FieldError id="postType-error" message={errors?.postType} />
      </div>

      {postType === 'case_study' ? (
        <CaseStudyFields initial={initial.caseStudy} error={errors?.caseStudy} />
      ) : null}

      <TagFields initial={initial.tags} suggestions={tagSuggestions} error={errors?.tags} />

      <SeriesFields initial={initial.series} seriesOptions={seriesOptions} error={errors?.series} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="slug" className="text-sm font-medium">
          Slug
        </label>
        <Input
          id="slug"
          name="slug"
          type="text"
          spellCheck={false}
          autoCapitalize="none"
          placeholder={mode === 'create' ? 'se-genera-desde-el-titulo' : undefined}
          value={slug}
          onChange={(event) => handleSlugChange(event.target.value)}
          aria-invalid={errors?.slug ? true : undefined}
          aria-describedby={errors?.slug ? 'slug-error' : 'slug-hint'}
        />
        <p id="slug-hint" className="text-xs text-muted">
          Se publica en <span className="text-ink">/{section}/{slug || 'mi-entrada'}</span>. Si lo
          dejas vacío, se genera a partir del título; se guarda en minúsculas y sin acentos.
        </p>
        <FieldError id="slug-error" message={errors?.slug} />
        {state?.slugConflict ? (
          <p className="text-xs text-muted">
            Ese slug ya pertenece a{' '}
            <Link
              href={`/admin/posts/${state.slugConflict.id}/edit`}
              className="font-medium text-accent underline underline-offset-2 transition-colors hover:text-accent-strong"
            >
              {state.slugConflict.title}
            </Link>
            . Abre esa entrada para cambiarlo o elige otro slug.
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="coverImage" className="text-sm font-medium">
          Portada
        </label>
        <Input
          id="coverImage"
          name="coverImage"
          type="text"
          required
          spellCheck={false}
          autoCapitalize="none"
          maxLength={COVER_IMAGE_MAX_LENGTH}
          placeholder="/images/covers/mi-entrada.webp"
          value={coverImage}
          onChange={(event) => setCoverImage(event.target.value)}
          aria-invalid={errors?.coverImage ? true : undefined}
          aria-describedby={errors?.coverImage ? 'coverImage-error' : 'coverImage-hint'}
        />
        <p id="coverImage-hint" className="text-xs text-muted">
          Ruta local en <span className="text-ink">/public</span> o URL absoluta. Debe ser un archivo{' '}
          <span className="text-ink">.webp</span>. Es obligatoria para publicar.
        </p>
        <FieldError id="coverImage-error" message={errors?.coverImage} />
        {coverPreview ? (
          <div className="relative mt-2 aspect-[16/9] w-full overflow-hidden rounded-card ring-1 ring-black/5">
            <Image
              src={coverPreview}
              alt="Vista previa de la portada"
              fill
              sizes="(min-width: 768px) 42rem, 100vw"
              unoptimized={coverPreview.startsWith('http')}
              className="object-cover"
            />
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-6">
        <Button type="submit" disabled={pending} size="md" className="self-start">
          {pending
            ? 'Guardando…'
            : mode === 'create'
              ? 'Crear borrador'
              : 'Guardar cambios'}
        </Button>
        <Link
          href="/admin/posts"
          className="text-sm font-medium text-muted transition-colors hover:text-ink"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
