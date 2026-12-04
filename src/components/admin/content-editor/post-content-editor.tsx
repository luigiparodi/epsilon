'use client';

import { useActionState, useMemo, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { cx } from '@/lib/cx';
import {
  docToHeadingSpans,
  docToListBlock,
  docToParagraphSpans,
  docToQuoteSpans,
  listToDoc,
  spansToHeadingDoc,
  spansToParagraphDoc,
  spansToQuoteDoc,
  validateEditableBlocks,
  type BlockIssue,
  type ContentEditorState,
  type EditableBlock,
  type EditableBlockKind,
} from '@/modules/content/editor';
import { CalloutBlockFields } from './callout-fields';
import { CodeBlockFields, ImageBlockFields, type FieldErrors } from './block-fields';
import { RichTextEditor } from './rich-text-editor';

type BlockKind = Exclude<EditableBlockKind, 'unknown' | 'heading'>;
type NewBlockKind = BlockKind | 'heading-2' | 'heading-3';

type FormAction = (
  state: ContentEditorState | undefined,
  formData: FormData,
) => Promise<ContentEditorState>;

const BLOCK_LABELS: Record<EditableBlockKind, string> = {
  paragraph: 'Párrafo',
  heading: 'Encabezado',
  list: 'Lista',
  quote: 'Cita',
  code: 'Código',
  image: 'Imagen',
  callout: 'Aviso',
  unknown: 'Bloque no editable',
};

const NEW_BLOCK_LABELS: Record<NewBlockKind, string> = {
  paragraph: 'Párrafo',
  'heading-2': 'Encabezado H2',
  'heading-3': 'Encabezado H3',
  list: 'Lista',
  quote: 'Cita',
  code: 'Código',
  image: 'Imagen',
  callout: 'Aviso',
};

function createBlock(kind: NewBlockKind, id: string): EditableBlock {
  switch (kind) {
    case 'heading-2':
      return { id, kind: 'heading', level: 2, spans: [] };
    case 'heading-3':
      return { id, kind: 'heading', level: 3, spans: [] };
    case 'list':
      return { id, kind: 'list', ordered: false, items: [{ spans: [] }] };
    case 'quote':
      return { id, kind: 'quote', spans: [], citation: '' };
    case 'code':
      return {
        id,
        kind: 'code',
        language: 'text',
        filename: '',
        highlightLines: '',
        code: '',
      };
    case 'image':
      return {
        id,
        kind: 'image',
        src: '',
        alt: '',
        width: '1200',
        height: '720',
        caption: '',
      };
    case 'callout':
      return { id, kind: 'callout', variant: 'note', title: [], spans: [] };
    case 'paragraph':
    default:
      return { id, kind: 'paragraph', spans: [] };
  }
}

function blockHeading(block: EditableBlock): string {
  if (block.kind === 'heading') {
    return `${BLOCK_LABELS.heading} H${block.level}`;
  }

  return BLOCK_LABELS[block.kind];
}

function friendlyIssue(issue: BlockIssue): string {
  if (issue.field === 'width') {
    return 'Indica un ancho válido (número entero positivo).';
  }

  if (issue.field === 'height') {
    return 'Indica un alto válido (número entero positivo).';
  }

  return issue.message;
}

function BlockActions({
  index,
  total,
  onMove,
  onDuplicate,
  onRemove,
}: {
  index: number;
  total: number;
  onMove: (delta: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const buttonClass =
    'rounded-full bg-line/40 px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-line hover:text-ink disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        onClick={() => onMove(-1)}
        disabled={index === 0}
        aria-label="Subir bloque"
        className={buttonClass}
      >
        ↑
      </button>
      <button
        type="button"
        onClick={() => onMove(1)}
        disabled={index === total - 1}
        aria-label="Bajar bloque"
        className={buttonClass}
      >
        ↓
      </button>
      <button type="button" onClick={onDuplicate} className={buttonClass}>
        Duplicar
      </button>
      <button
        type="button"
        onClick={onRemove}
        className={cx(buttonClass, 'hover:bg-danger-soft hover:text-danger')}
      >
        Eliminar
      </button>
    </div>
  );
}

export function PostContentEditor({
  initialBlocks,
  action,
}: {
  initialBlocks: EditableBlock[];
  action: FormAction;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [blocks, setBlocks] = useState<EditableBlock[]>(() =>
    initialBlocks.length > 0
      ? initialBlocks
      : [{ id: 'block-0', kind: 'paragraph', spans: [] }],
  );
  const nextId = useRef(initialBlocks.length + 1);
  const [newKind, setNewKind] = useState<NewBlockKind>('paragraph');
  const [focusId, setFocusId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [dirty, setDirty] = useState(false);

  const validation = useMemo(() => validateEditableBlocks(blocks), [blocks]);
  const issues = validation.ok ? [] : validation.issues;
  const showErrors = submitted || Boolean(state?.blockErrors);

  function markDirty() {
    setDirty(true);
  }

  function patchBlock(id: string, patch: Record<string, unknown>) {
    setBlocks((current) =>
      current.map((block) => (block.id === id ? ({ ...block, ...patch } as EditableBlock) : block)),
    );
    markDirty();
  }

  function addBlock() {
    const id = `block-${nextId.current}`;
    nextId.current += 1;
    setBlocks((current) => [...current, createBlock(newKind, id)]);
    setFocusId(id);
    markDirty();
  }

  function moveBlock(index: number, delta: number) {
    setBlocks((current) => {
      const target = index + delta;

      if (target < 0 || target >= current.length) {
        return current;
      }

      const next = [...current];
      const moved = next[index];

      if (!moved) {
        return current;
      }

      next[index] = next[target] as EditableBlock;
      next[target] = moved;
      return next;
    });
    markDirty();
  }

  function duplicateBlock(index: number) {
    setBlocks((current) => {
      const source = current[index];

      if (!source) {
        return current;
      }

      const id = `block-${nextId.current}`;
      nextId.current += 1;
      const clone = structuredClone(source);
      clone.id = id;
      const next = [...current];
      next.splice(index + 1, 0, clone);
      setFocusId(id);
      return next;
    });
    markDirty();
  }

  function removeBlock(index: number) {
    setBlocks((current) => current.filter((_, position) => position !== index));
    markDirty();
  }

  function issueList(index: number): BlockIssue[] {
    return showErrors ? issues.filter((issue) => issue.blockIndex === index) : [];
  }

  function fieldErrors(index: number): FieldErrors {
    const found: FieldErrors = {};

    for (const issue of issueList(index)) {
      if (issue.field && !found[issue.field]) {
        found[issue.field] = friendlyIssue(issue);
      }
    }

    return found;
  }

  const globalIssues = showErrors ? issues.filter((issue) => issue.blockIndex < 0) : [];

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        setSubmitted(true);

        if (!validation.ok) {
          event.preventDefault();
        }
      }}
      className="flex flex-col gap-5"
      noValidate
    >
      <input type="hidden" name="content" value={JSON.stringify(validation.content)} />

      {state?.formError ? <Alert>{state.formError}</Alert> : null}

      {globalIssues.length > 0 ? (
        <Alert>{globalIssues[0]?.message ?? 'El contenido no es válido.'}</Alert>
      ) : null}

      {blocks.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-surface-raised/70 px-4 py-10 text-center text-sm text-muted">
          No hay bloques. Agrega el primero para empezar.
        </p>
      ) : (
        <ol className="flex flex-col gap-4">
          {blocks.map((block, index) => {
            const errors = issueList(index);
            const heading = blockHeading(block);

            return (
              <li
                key={block.id}
                className="overflow-hidden rounded-card bg-surface-raised shadow-card ring-1 ring-black/5"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line bg-surface/70 px-4 py-2.5">
                  <p className="text-[12px] font-medium text-muted">
                    {heading}
                    <span className="ml-2 text-muted">
                      {index + 1} de {blocks.length}
                    </span>
                  </p>
                  <BlockActions
                    index={index}
                    total={blocks.length}
                    onMove={(delta) => moveBlock(index, delta)}
                    onDuplicate={() => duplicateBlock(index)}
                    onRemove={() => removeBlock(index)}
                  />
                </div>

                <div className="p-4 sm:p-5">
                  {block.kind === 'paragraph' ? (
                    <RichTextEditor
                      variant="paragraph"
                      initialDoc={spansToParagraphDoc(block.spans)}
                      onChange={(doc) =>
                        patchBlock(block.id, { spans: docToParagraphSpans(doc) })
                      }
                      ariaLabel={`Párrafo ${index + 1}`}
                      autoFocus={focusId === block.id}
                    />
                  ) : null}

                  {block.kind === 'heading' ? (
                    <RichTextEditor
                      variant="heading"
                      initialDoc={spansToHeadingDoc(block.level, block.spans)}
                      onChange={(doc) =>
                        patchBlock(block.id, { spans: docToHeadingSpans(doc) })
                      }
                      ariaLabel={`Encabezado H${block.level} ${index + 1}`}
                      autoFocus={focusId === block.id}
                    />
                  ) : null}

                  {block.kind === 'quote' ? (
                    <div className="grid gap-4">
                      <RichTextEditor
                        variant="quote"
                        initialDoc={spansToQuoteDoc(block.spans)}
                        onChange={(doc) =>
                          patchBlock(block.id, { spans: docToQuoteSpans(doc) })
                        }
                        ariaLabel={`Cita ${index + 1}`}
                        autoFocus={focusId === block.id}
                      />
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor={`${block.id}-citation`}
                          className="text-sm font-medium"
                        >
                          Fuente o nota{' '}
                          <span className="font-normal text-muted">(opcional)</span>
                        </label>
                        <Input
                          id={`${block.id}-citation`}
                          value={block.citation}
                          onChange={(event) =>
                            patchBlock(block.id, { citation: event.target.value })
                          }
                          placeholder="Autor, libro o nota de trabajo"
                        />
                      </div>
                    </div>
                  ) : null}

                  {block.kind === 'list' ? (
                    <RichTextEditor
                      variant="list"
                      initialDoc={listToDoc({
                        type: 'list',
                        ordered: block.ordered,
                        items: block.items,
                      })}
                      onChange={(doc) => {
                        const list = docToListBlock(doc, block.ordered);

                        if (list) {
                          patchBlock(block.id, {
                            ordered: list.ordered,
                            items: list.items,
                          });
                        }
                      }}
                      ariaLabel={`Lista ${index + 1}`}
                      autoFocus={focusId === block.id}
                    />
                  ) : null}

                  {block.kind === 'code' ? (
                    <CodeBlockFields
                      block={block}
                      errors={fieldErrors(index)}
                      onChange={(patch) => patchBlock(block.id, patch)}
                    />
                  ) : null}

                  {block.kind === 'image' ? (
                    <ImageBlockFields
                      block={block}
                      errors={fieldErrors(index)}
                      onChange={(patch) => patchBlock(block.id, patch)}
                    />
                  ) : null}

                  {block.kind === 'callout' ? (
                    <CalloutBlockFields
                      block={block}
                      onChange={(patch) => patchBlock(block.id, patch)}
                    />
                  ) : null}

                  {block.kind === 'unknown' ? (
                    <div className="grid gap-2">
                      <p className="text-sm text-muted">
                        Este bloque pertenece a una versión más nueva. Se conserva tal cual y no
                        se puede editar aquí.
                      </p>
                      <pre className="overflow-x-auto rounded-xs bg-surface p-3 font-code text-xs leading-relaxed">
                        {JSON.stringify(block.raw, null, 2)}
                      </pre>
                    </div>
                  ) : null}

                  {errors.length > 0 ? (
                    <ul className="mt-3 grid gap-1 border-t border-danger/20 pt-3">
                      {errors.map((issue, position) => (
                        <li key={`${issue.field ?? 'block'}-${position}`} className="text-xs text-danger">
                          {friendlyIssue(issue)}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="flex flex-wrap items-end gap-3 rounded-card bg-surface-raised p-4 shadow-card ring-1 ring-black/5">
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <label htmlFor="new-block-kind" className="text-sm font-medium">
            Agregar bloque
          </label>
          <Select
            id="new-block-kind"
            value={newKind}
            onChange={(event) => setNewKind(event.target.value as NewBlockKind)}
            className="max-w-xs"
          >
            {(Object.keys(NEW_BLOCK_LABELS) as NewBlockKind[]).map((kind) => (
              <option key={kind} value={kind}>
                {NEW_BLOCK_LABELS[kind]}
              </option>
            ))}
          </Select>
        </div>
        <Button type="button" onClick={addBlock} variant="secondary" size="md">
          Agregar
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-6">
        <Button type="submit" disabled={pending} size="md">
          {pending ? 'Guardando…' : 'Guardar contenido'}
        </Button>
        <p className="text-[13px] text-muted">
          {dirty ? 'Hay cambios sin guardar.' : 'Contenido sincronizado con la base.'}
        </p>
      </div>

      <details className="overflow-hidden rounded-card bg-surface-raised shadow-card ring-1 ring-black/5">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium text-accent">
          Ver JSON de bloques (solo lectura)
        </summary>
        <pre className="max-h-80 overflow-auto border-t border-line p-5 font-code text-xs leading-relaxed">
          {JSON.stringify(validation.content, null, 2)}
        </pre>
      </details>
    </form>
  );
}
