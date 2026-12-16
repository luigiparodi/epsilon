'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type {
  CaseStudyLink,
  CaseStudyLinkKind,
  CaseStudyMetadata,
  CaseStudyOutcome,
} from '@/db/collections';
import {
  CASE_STUDY_LINKS_MAX,
  CASE_STUDY_LINK_KINDS,
  CASE_STUDY_LINK_KIND_LABELS,
  CASE_STUDY_LINK_LABEL_MAX_LENGTH,
  CASE_STUDY_LINK_URL_MAX_LENGTH,
  CASE_STUDY_OUTCOMES_MAX,
  CASE_STUDY_OUTCOME_LABEL_MAX_LENGTH,
  CASE_STUDY_OUTCOME_VALUE_MAX_LENGTH,
  CASE_STUDY_ROLE_MAX_LENGTH,
  CASE_STUDY_STACK_MAX_ITEMS,
  CASE_STUDY_STACK_ITEM_MAX_LENGTH,
  CASE_STUDY_YEAR_MIN,
} from '@/modules/content/case-study';
import { cx } from '@/lib/cx';

const EMPTY_OUTCOME: CaseStudyOutcome = { label: '', value: '' };
const EMPTY_LINK: CaseStudyLink = { label: '', url: '', kind: 'repo' };

/**
 * Campos de portafolio. El formulario nativo solo envía texto, así que el
 * estado se serializa a JSON en un campo oculto y el servidor lo vuelve a
 * validar. Las filas vacías se descartan antes de enviarlas.
 */
export function CaseStudyFields({
  initial,
  error,
}: {
  initial?: CaseStudyMetadata;
  error?: string;
}) {
  const errorId = useId();
  const [role, setRole] = useState(initial?.role ?? '');
  const [year, setYear] = useState(initial?.year ? String(initial.year) : '');
  const [stack, setStack] = useState((initial?.stack ?? []).join(', '));
  const [outcomes, setOutcomes] = useState<CaseStudyOutcome[]>(initial?.outcomes ?? []);
  const [links, setLinks] = useState<CaseStudyLink[]>(initial?.links ?? []);

  const maxYear = new Date().getUTCFullYear() + 1;
  const stackItems = stack
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const serialized = JSON.stringify({
    ...(role.trim() ? { role: role.trim() } : {}),
    ...(year.trim() ? { year: Number(year) } : {}),
    stack: stackItems,
    outcomes: outcomes.filter((row) => row.label.trim() || row.value.trim()),
    links: links.filter((row) => row.label.trim() || row.url.trim()),
  });

  function updateOutcome(index: number, patch: Partial<CaseStudyOutcome>) {
    setOutcomes((rows) => rows.map((row, position) => (position === index ? { ...row, ...patch } : row)));
  }

  function updateLink(index: number, patch: Partial<CaseStudyLink>) {
    setLinks((rows) => rows.map((row, position) => (position === index ? { ...row, ...patch } : row)));
  }

  return (
    <fieldset
      className="flex flex-col gap-5 rounded-card border border-line p-5"
      aria-describedby={error ? errorId : undefined}
    >
      <legend className="px-1 text-sm font-semibold">Portafolio</legend>
      <p className="text-xs leading-relaxed text-muted">
        La ficha aparece en <span className="text-ink">/work</span>. El rol, el año y al menos una
        tecnología son obligatorios para publicar.
      </p>

      <input type="hidden" name="caseStudy" value={serialized} />

      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Rol
          <Input
            type="text"
            maxLength={CASE_STUDY_ROLE_MAX_LENGTH}
            placeholder="Tech lead, diseñador de producto…"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Año
          <Input
            type="number"
            inputMode="numeric"
            min={CASE_STUDY_YEAR_MIN}
            max={maxYear}
            placeholder={String(new Date().getUTCFullYear())}
            value={year}
            onChange={(event) => setYear(event.target.value)}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Stack
        <Input
          type="text"
          spellCheck={false}
          placeholder="Next.js, TypeScript, MongoDB"
          value={stack}
          onChange={(event) => setStack(event.target.value)}
        />
        <span className="text-xs font-normal text-muted">
          Separa las tecnologías con comas. Hasta {CASE_STUDY_STACK_MAX_ITEMS}; cada una puede
          tener {CASE_STUDY_STACK_ITEM_MAX_LENGTH} caracteres.
        </span>
      </label>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Resultados</p>
            <p className="text-xs text-muted">Métricas o cambios concretos. Hasta tres.</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={outcomes.length >= CASE_STUDY_OUTCOMES_MAX}
            onClick={() => setOutcomes((rows) => [...rows, { ...EMPTY_OUTCOME }])}
          >
            Añadir resultado
          </Button>
        </div>

        {outcomes.length === 0 ? (
          <p className="text-xs text-muted">Sin resultados todavía.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {outcomes.map((outcome, index) => (
              <li
                key={index}
                className={cx(
                  'grid gap-3 rounded-field border border-line p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end',
                )}
              >
                <label className="flex flex-col gap-1.5 text-xs text-muted">
                  Etiqueta
                  <Input
                    type="text"
                    maxLength={CASE_STUDY_OUTCOME_LABEL_MAX_LENGTH}
                    placeholder="Latencia"
                    value={outcome.label}
                    onChange={(event) => updateOutcome(index, { label: event.target.value })}
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-xs text-muted">
                  Valor
                  <Input
                    type="text"
                    maxLength={CASE_STUDY_OUTCOME_VALUE_MAX_LENGTH}
                    placeholder="−40 %"
                    value={outcome.value}
                    onChange={(event) => updateOutcome(index, { value: event.target.value })}
                  />
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setOutcomes((rows) => rows.filter((_, position) => position !== index))
                  }
                >
                  Quitar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Enlaces</p>
            <p className="text-xs text-muted">Repositorio, demo o artículo. Hasta cuatro.</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={links.length >= CASE_STUDY_LINKS_MAX}
            onClick={() => setLinks((rows) => [...rows, { ...EMPTY_LINK }])}
          >
            Añadir enlace
          </Button>
        </div>

        {links.length === 0 ? (
          <p className="text-xs text-muted">Sin enlaces todavía.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {links.map((link, index) => (
              <li
                key={index}
                className="grid gap-3 rounded-field border border-line p-3 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-end"
              >
                <label className="flex flex-col gap-1.5 text-xs text-muted">
                  Etiqueta
                  <Input
                    type="text"
                    maxLength={CASE_STUDY_LINK_LABEL_MAX_LENGTH}
                    placeholder="Repositorio"
                    value={link.label}
                    onChange={(event) => updateLink(index, { label: event.target.value })}
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-xs text-muted">
                  URL
                  <Input
                    type="url"
                    spellCheck={false}
                    maxLength={CASE_STUDY_LINK_URL_MAX_LENGTH}
                    placeholder="https://github.com/…"
                    value={link.url}
                    onChange={(event) => updateLink(index, { url: event.target.value })}
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-xs text-muted">
                  Tipo
                  <Select
                    value={link.kind}
                    onChange={(event) =>
                      updateLink(index, { kind: event.target.value as CaseStudyLinkKind })
                    }
                  >
                    {CASE_STUDY_LINK_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {CASE_STUDY_LINK_KIND_LABELS[kind]}
                      </option>
                    ))}
                  </Select>
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setLinks((rows) => rows.filter((_, position) => position !== index))}
                >
                  Quitar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
