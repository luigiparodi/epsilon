'use client';

import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { PostSeries } from '@/db/collections';
import type { SeriesOption } from '@/modules/content/repository';
import { MAX_SERIES_ORDER, MAX_SERIES_TITLE_LENGTH } from '@/modules/content/series';

type SeriesMode = 'none' | 'existing' | 'new';

/**
 * Serie de una entrada: sin serie, una existente o una nueva con título y
 * número de parte. El servidor deriva el slug del título o reutiliza el de la
 * serie elegida y es quien valida el orden único.
 */
export function SeriesFields({
  initial,
  seriesOptions,
  error,
}: {
  initial?: PostSeries;
  seriesOptions: readonly SeriesOption[];
  error?: string;
}) {
  const modeId = useId();
  const existingId = useId();
  const titleId = useId();
  const orderId = useId();
  const errorId = useId();
  const initialInOptions =
    initial !== undefined && seriesOptions.some((option) => option.slug === initial.slug);
  const [mode, setMode] = useState<SeriesMode>(
    initial ? (initialInOptions ? 'existing' : 'new') : 'none',
  );
  const [selectedSlug, setSelectedSlug] = useState(
    initialInOptions ? initial.slug : (seriesOptions[0]?.slug ?? ''),
  );
  const [title, setTitle] = useState(initial?.title ?? '');
  const [order, setOrder] = useState(initial ? String(initial.order) : '1');
  const selected = seriesOptions.find((option) => option.slug === selectedSlug);

  const serialized =
    mode === 'none'
      ? ''
      : mode === 'existing' && selected
        ? JSON.stringify({ slug: selected.slug, title: selected.title, order })
        : mode === 'new'
          ? JSON.stringify({ title, order })
          : '';

  function handleModeChange(next: SeriesMode) {
    setMode(next);

    if (next === 'existing' && !selectedSlug && seriesOptions[0]) {
      setSelectedSlug(seriesOptions[0].slug);
    }
  }

  return (
    <fieldset
      className="flex flex-col gap-4 rounded-card border border-line p-5"
      aria-describedby={error ? errorId : undefined}
    >
      <legend className="px-1 text-sm font-semibold">Serie</legend>

      <p className="text-xs leading-relaxed text-muted">
        Agrupa entradas en una secuencia ordenada. Una entrada pertenece como máximo a una serie;
        las partes no publicadas no aparecen en la página pública.
      </p>

      <input type="hidden" name="series" value={serialized} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor={modeId} className="text-sm font-medium">
          Pertenencia a una serie
        </label>
        <Select
          id={modeId}
          value={mode}
          onChange={(event) => handleModeChange(event.target.value as SeriesMode)}
        >
          <option value="none">Sin serie</option>
          {seriesOptions.length > 0 ? <option value="existing">Serie existente</option> : null}
          <option value="new">Nueva serie</option>
        </Select>
      </div>

      {mode === 'existing' ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={existingId} className="text-sm font-medium">
            Serie
          </label>
          <Select
            id={existingId}
            value={selectedSlug}
            onChange={(event) => setSelectedSlug(event.target.value)}
          >
            {seriesOptions.map((option) => (
              <option key={option.slug} value={option.slug}>
                {option.title}
              </option>
            ))}
          </Select>
          {selected ? (
            <p className="text-xs text-muted">
              El título y el slug se toman de la serie existente.
            </p>
          ) : null}
        </div>
      ) : null}

      {mode === 'new' ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={titleId} className="text-sm font-medium">
            Título de la serie
          </label>
          <Input
            id={titleId}
            type="text"
            maxLength={MAX_SERIES_TITLE_LENGTH}
            placeholder="Construir Epsilon"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <p className="text-xs text-muted">
            El slug de la serie se genera a partir del título.
          </p>
        </div>
      ) : null}

      {mode !== 'none' ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={orderId} className="text-sm font-medium">
            Número de parte
          </label>
          <Input
            id={orderId}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_SERIES_ORDER}
            step={1}
            value={order}
            onChange={(event) => setOrder(event.target.value)}
            className="sm:w-36"
          />
          <p className="text-xs text-muted">
            Entero del 1 al {MAX_SERIES_ORDER}, único dentro de la serie.
          </p>
        </div>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
