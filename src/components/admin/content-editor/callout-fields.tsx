'use client';

import { Select } from '@/components/ui/select';
import {
  docToParagraphSpans,
  spansToParagraphDoc,
  type CalloutVariant,
  type EditableBlock,
} from '@/modules/content/editor';
import { RichTextEditor } from './rich-text-editor';

type CalloutBlock = Extract<EditableBlock, { kind: 'callout' }>;

const CALLOUT_LABELS: Record<CalloutVariant, string> = {
  note: 'Nota',
  tip: 'Consejo',
  warning: 'Advertencia',
  danger: 'Peligro',
};

export function CalloutBlockFields({
  block,
  onChange,
}: {
  block: CalloutBlock;
  onChange: (patch: Partial<CalloutBlock>) => void;
}) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${block.id}-variant`} className="text-sm font-medium">
          Variante
        </label>
        <Select
          id={`${block.id}-variant`}
          value={block.variant}
          onChange={(event) => onChange({ variant: event.target.value as CalloutVariant })}
          className="max-w-xs"
        >
          {(Object.keys(CALLOUT_LABELS) as CalloutVariant[]).map((value) => (
            <option key={value} value={value}>
              {CALLOUT_LABELS[value]}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-medium">Título</p>
        <RichTextEditor
          variant="inline"
          initialDoc={spansToParagraphDoc(block.title)}
          onChange={(doc) => onChange({ title: docToParagraphSpans(doc) })}
          ariaLabel="Título del aviso"
          placeholder="Título opcional"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-medium">Texto</p>
        <RichTextEditor
          variant="inline"
          initialDoc={spansToParagraphDoc(block.spans)}
          onChange={(doc) => onChange({ spans: docToParagraphSpans(doc) })}
          ariaLabel="Texto del aviso"
          placeholder="Escribe el aviso…"
        />
      </div>
    </div>
  );
}
