'use client';

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { EditableBlock } from '@/modules/content/editor';

type CodeBlock = Extract<EditableBlock, { kind: 'code' }>;
type ImageBlock = Extract<EditableBlock, { kind: 'image' }>;

export type FieldErrors = Record<string, string>;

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

export function CodeBlockFields({
  block,
  errors,
  onChange,
}: {
  block: CodeBlock;
  errors: FieldErrors;
  onChange: (patch: Partial<CodeBlock>) => void;
}) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${block.id}-language`} className="text-sm font-medium">
            Lenguaje
          </label>
          <Input
            id={`${block.id}-language`}
            value={block.language}
            onChange={(event) => onChange({ language: event.target.value })}
            placeholder="typescript"
            spellCheck={false}
            aria-invalid={errors.language ? true : undefined}
            aria-describedby={errors.language ? `${block.id}-language-error` : undefined}
          />
          <FieldError id={`${block.id}-language-error`} message={errors.language} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${block.id}-filename`} className="text-sm font-medium">
            Archivo <span className="font-normal text-muted">(opcional)</span>
          </label>
          <Input
            id={`${block.id}-filename`}
            value={block.filename}
            onChange={(event) => onChange({ filename: event.target.value })}
            placeholder="src/modules/ejemplo.ts"
            spellCheck={false}
            aria-invalid={errors.filename ? true : undefined}
            aria-describedby={errors.filename ? `${block.id}-filename-error` : undefined}
          />
          <FieldError id={`${block.id}-filename-error`} message={errors.filename} />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${block.id}-highlight`} className="text-sm font-medium">
          Líneas resaltadas <span className="font-normal text-muted">(opcional)</span>
        </label>
        <Input
          id={`${block.id}-highlight`}
          value={block.highlightLines}
          onChange={(event) => onChange({ highlightLines: event.target.value })}
          placeholder="2, 3, 5"
          inputMode="numeric"
          aria-invalid={errors.highlightLines ? true : undefined}
          aria-describedby={
            errors.highlightLines ? `${block.id}-highlight-error` : `${block.id}-highlight-hint`
          }
        />
        <p id={`${block.id}-highlight-hint`} className="text-xs text-muted">
          Números de línea separados por comas. Deben existir en el código.
        </p>
        <FieldError id={`${block.id}-highlight-error`} message={errors.highlightLines} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${block.id}-code`} className="text-sm font-medium">
          Código
        </label>
        <Textarea
          id={`${block.id}-code`}
          value={block.code}
          onChange={(event) => onChange({ code: event.target.value })}
          rows={8}
          spellCheck={false}
          className="font-code text-xs leading-relaxed"
          aria-invalid={errors.code ? true : undefined}
          aria-describedby={errors.code ? `${block.id}-code-error` : undefined}
        />
        <FieldError id={`${block.id}-code-error`} message={errors.code} />
      </div>
    </div>
  );
}

export function ImageBlockFields({
  block,
  errors,
  onChange,
}: {
  block: ImageBlock;
  errors: FieldErrors;
  onChange: (patch: Partial<ImageBlock>) => void;
}) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${block.id}-src`} className="text-sm font-medium">
          Ruta o URL
        </label>
        <Input
          id={`${block.id}-src`}
          value={block.src}
          onChange={(event) => onChange({ src: event.target.value })}
          placeholder="/images/foto.jpg o https://ejemplo.com/foto.jpg"
          spellCheck={false}
          aria-invalid={errors.src ? true : undefined}
          aria-describedby={errors.src ? `${block.id}-src-error` : undefined}
        />
        <FieldError id={`${block.id}-src-error`} message={errors.src} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${block.id}-alt`} className="text-sm font-medium">
          Texto alternativo
        </label>
        <Input
          id={`${block.id}-alt`}
          value={block.alt}
          onChange={(event) => onChange({ alt: event.target.value })}
          placeholder="Describe la imagen para quien no puede verla"
          aria-invalid={errors.alt ? true : undefined}
          aria-describedby={errors.alt ? `${block.id}-alt-error` : undefined}
        />
        <FieldError id={`${block.id}-alt-error`} message={errors.alt} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${block.id}-width`} className="text-sm font-medium">
            Ancho
          </label>
          <Input
            id={`${block.id}-width`}
            type="number"
            min={1}
            max={20_000}
            value={block.width}
            onChange={(event) => onChange({ width: event.target.value })}
            aria-invalid={errors.width ? true : undefined}
            aria-describedby={errors.width ? `${block.id}-width-error` : undefined}
          />
          <FieldError id={`${block.id}-width-error`} message={errors.width} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${block.id}-height`} className="text-sm font-medium">
            Alto
          </label>
          <Input
            id={`${block.id}-height`}
            type="number"
            min={1}
            max={20_000}
            value={block.height}
            onChange={(event) => onChange({ height: event.target.value })}
            aria-invalid={errors.height ? true : undefined}
            aria-describedby={errors.height ? `${block.id}-height-error` : undefined}
          />
          <FieldError id={`${block.id}-height-error`} message={errors.height} />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${block.id}-caption`} className="text-sm font-medium">
          Pie de imagen <span className="font-normal text-muted">(opcional)</span>
        </label>
        <Input
          id={`${block.id}-caption`}
          value={block.caption}
          onChange={(event) => onChange({ caption: event.target.value })}
          aria-invalid={errors.caption ? true : undefined}
          aria-describedby={errors.caption ? `${block.id}-caption-error` : undefined}
        />
        <FieldError id={`${block.id}-caption-error`} message={errors.caption} />
      </div>
    </div>
  );
}
