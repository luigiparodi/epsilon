'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PostTag } from '@/db/collections';
import type { TagSuggestion } from '@/modules/content/repository';
import { MAX_TAGS, TAG_MAX_LENGTH, normalizeTagLabel, tagSlug } from '@/modules/content/tags';

/**
 * Etiquetas libres del panel. Los chips viven en estado local y se envían como
 * JSON en un campo oculto; el servidor vuelve a normalizar y validar. Las
 * sugerencias salen de las etiquetas ya usadas en el archivo.
 */
export function TagFields({
  initial = [],
  suggestions,
  error,
}: {
  initial?: readonly PostTag[];
  suggestions: readonly TagSuggestion[];
  error?: string;
}) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const [tags, setTags] = useState<string[]>(() => initial.map((tag) => tag.label));
  const [draft, setDraft] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const message = localError ?? error;
  const usedSlugs = new Set(tags.map(tagSlug));
  const availableSuggestions = suggestions.filter((suggestion) => !usedSlugs.has(suggestion.slug));
  const full = tags.length >= MAX_TAGS;

  function addTag(raw: string) {
    const label = normalizeTagLabel(raw);

    if (label.length === 0) {
      setLocalError('Escribe una etiqueta antes de añadirla.');
      return;
    }

    if (label.length > TAG_MAX_LENGTH) {
      setLocalError(`Cada etiqueta puede tener hasta ${TAG_MAX_LENGTH} caracteres.`);
      return;
    }

    const slug = tagSlug(label);

    if (!slug) {
      setLocalError('La etiqueta necesita al menos una letra o un número.');
      return;
    }

    if (usedSlugs.has(slug)) {
      // Un duplicado por slug no crea dos chips; se limpia la entrada.
      setDraft('');
      setLocalError(null);
      return;
    }

    if (full) {
      setLocalError(`Puedes asignar hasta ${MAX_TAGS} etiquetas.`);
      return;
    }

    setTags((current) => [...current, label]);
    setDraft('');
    setLocalError(null);
  }

  function removeTag(index: number) {
    setTags((current) => current.filter((_, position) => position !== index));
    setLocalError(null);
  }

  return (
    <fieldset
      className="flex flex-col gap-4 rounded-card border border-line p-5"
      aria-describedby={message ? errorId : hintId}
    >
      <div className="flex items-baseline justify-between gap-4">
        <legend className="px-1 text-sm font-semibold">Etiquetas</legend>
        <p className="text-xs text-muted tabular-nums">
          {tags.length}/{MAX_TAGS}
        </p>
      </div>

      <p id={hintId} className="text-xs leading-relaxed text-muted">
        Hasta {MAX_TAGS} etiquetas de {TAG_MAX_LENGTH} caracteres. Las variantes de mayúsculas,
        espacios o acentos reutilizan la misma etiqueta.
      </p>

      <input type="hidden" name="tags" value={JSON.stringify(tags)} />

      <div className="flex flex-wrap gap-2">
        {tags.length === 0 ? (
          <p className="text-xs text-muted">Sin etiquetas todavía.</p>
        ) : (
          tags.map((label, index) => (
            <span
              key={`${tagSlug(label)}-${index}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft py-1 pr-1.5 pl-3 text-[13px] font-medium text-accent"
            >
              {label}
              <button
                type="button"
                onClick={() => removeTag(index)}
                aria-label={`Quitar la etiqueta ${label}`}
                className="inline-flex size-5 items-center justify-center rounded-full text-accent transition-colors hover:bg-accent hover:text-white"
              >
                <span aria-hidden>×</span>
              </button>
            </span>
          ))
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-medium">
          Añadir etiqueta
        </label>
        <div className="flex gap-2">
          <Input
            id={inputId}
            type="text"
            value={draft}
            maxLength={TAG_MAX_LENGTH}
            placeholder="Diseño editorial"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ',') {
                event.preventDefault();
                addTag(draft);
              }
            }}
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? errorId : hintId}
          />
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={full}
            onClick={() => addTag(draft)}
            className="shrink-0"
          >
            Añadir
          </Button>
        </div>
        <p className="text-xs text-muted">
          Pulsa Enter o escribe una coma para añadirla. {full ? 'Alcanzaste el límite.' : ''}
        </p>
      </div>

      {availableSuggestions.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted">Sugerencias existentes</p>
          <ul className="flex flex-wrap gap-2">
            {availableSuggestions.map((suggestion) => (
              <li key={suggestion.slug}>
                <button
                  type="button"
                  disabled={full}
                  onClick={() => addTag(suggestion.label)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-ink-soft transition-colors hover:border-accent hover:text-accent disabled:pointer-events-none disabled:opacity-40"
                >
                  {suggestion.label}
                  <span className="text-muted tabular-nums">{suggestion.count}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {message ? (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {message}
        </p>
      ) : null}
    </fieldset>
  );
}
