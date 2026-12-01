import Image from 'next/image';
import { Fragment, type ReactNode } from 'react';
import { toRenderableDocument } from '@/modules/content/document';
import { createHeadingIdGenerator, inlineText } from '@/modules/content/headings';
import { highlightCode } from '@/modules/content/highlight';
import {
  isKnownRichBlock,
  type InlineContent,
  type KnownRichBlock,
  type ListBlock as ListBlockType,
  type TextSpan,
} from '@/modules/content/rich-blocks';

type ParagraphBlock = Extract<KnownRichBlock, { type: 'paragraph' }>;
type HeadingBlock = Extract<KnownRichBlock, { type: 'heading' }>;
type QuoteBlock = Extract<KnownRichBlock, { type: 'quote' }>;
type CodeBlock = Extract<KnownRichBlock, { type: 'code' }>;
type ImageBlock = Extract<KnownRichBlock, { type: 'image' }>;
type CalloutBlock = Extract<KnownRichBlock, { type: 'callout' }>;

const CALLOUT_VARIANTS = {
  note: {
    label: 'Nota',
    className: 'border-accent bg-accent-soft text-ink',
  },
  tip: {
    label: 'Consejo',
    className: 'border-emerald-600 bg-emerald-50 text-emerald-950',
  },
  warning: {
    label: 'Advertencia',
    className: 'border-amber-600 bg-amber-50 text-amber-950',
  },
  danger: {
    label: 'Peligro',
    className: 'border-danger bg-danger-soft text-danger',
  },
} as const;

function renderSpan(span: TextSpan, key: number): ReactNode {
  let node: ReactNode = span.text;
  const marks = span.marks ?? [];

  if (marks.includes('code')) {
    node = (
      <code className="rounded-xs bg-accent-soft px-1 py-0.5 font-mono text-[0.9em] text-ink">
        {node}
      </code>
    );
  }

  if (marks.includes('strike')) {
    node = <s>{node}</s>;
  }

  if (marks.includes('italic')) {
    node = <em>{node}</em>;
  }

  if (marks.includes('bold')) {
    node = <strong>{node}</strong>;
  }

  if (span.href) {
    node = (
      <a
        href={span.href}
        className="text-accent underline decoration-line-strong underline-offset-2 transition-colors hover:decoration-accent"
      >
        {node}
      </a>
    );
  }

  return <Fragment key={key}>{node}</Fragment>;
}

export function InlineText({ spans }: { spans: InlineContent }) {
  return <>{spans.map(renderSpan)}</>;
}

export function ParagraphBlockView({ block }: { block: ParagraphBlock }) {
  return (
    <p className="my-0 text-[1.0625rem] leading-8 text-ink-soft">
      <InlineText spans={block.spans} />
    </p>
  );
}

export function HeadingBlockView({ block, id }: { block: HeadingBlock; id: string }) {
  if (block.level === 3) {
    return (
      <h3 id={id} className="mt-2 scroll-mt-24 font-serif text-xl tracking-tight">
        <InlineText spans={block.spans} />
      </h3>
    );
  }

  return (
    <h2 id={id} className="mt-2 scroll-mt-24 font-serif text-2xl tracking-tight">
      <InlineText spans={block.spans} />
    </h2>
  );
}

export function ListBlockView({ block }: { block: ListBlockType }) {
  const items = block.items.map((item, itemIndex) => (
    <li key={itemIndex}>
      <InlineText spans={item.spans} />
      {item.children?.map((child, childIndex) => (
        <div key={childIndex} className="mt-2">
          <ListBlockView block={child} />
        </div>
      ))}
    </li>
  ));

  if (block.ordered) {
    return (
      <ol className="my-0 flex list-decimal flex-col gap-2 pl-6 text-[1.0625rem] leading-8 text-ink-soft marker:text-muted">
        {items}
      </ol>
    );
  }

  return (
    <ul className="my-0 flex list-disc flex-col gap-2 pl-6 text-[1.0625rem] leading-8 text-ink-soft marker:text-muted">
      {items}
    </ul>
  );
}

export function QuoteBlockView({ block }: { block: QuoteBlock }) {
  return (
    <blockquote className="my-0 border-l-2 border-accent pl-5 font-serif text-lg leading-8 text-ink-soft italic">
      <p className="my-0">
        <InlineText spans={block.spans} />
      </p>
      {block.citation ? (
        <footer className="mt-2 font-mono text-xs font-normal tracking-widest text-muted not-italic uppercase">
          — {block.citation}
        </footer>
      ) : null}
    </blockquote>
  );
}

export function CalloutBlockView({ block }: { block: CalloutBlock }) {
  const variant = CALLOUT_VARIANTS[block.variant];
  const titleText = block.title ? inlineText(block.title) : '';

  return (
    <aside
      role="note"
      aria-label={titleText ? `${variant.label}: ${titleText}` : variant.label}
      className={`my-0 rounded-sm border-l-4 px-5 py-4 ${variant.className}`}
    >
      <p className="my-0 font-mono text-[0.6875rem] tracking-widest uppercase opacity-80">
        {variant.label}
      </p>
      {block.title ? (
        <p className="mt-1 my-0 font-semibold">
          <InlineText spans={block.title} />
        </p>
      ) : null}
      <p className="mt-1 my-0 text-[1rem] leading-7">
        <InlineText spans={block.spans} />
      </p>
    </aside>
  );
}

function shouldSkipOptimization(src: string): boolean {
  return src.startsWith('http') || src.endsWith('.svg');
}

export function ImageBlockView({ block }: { block: ImageBlock }) {
  return (
    <figure className="my-0 flex flex-col gap-3">
      <Image
        src={block.src}
        alt={block.alt}
        width={block.width}
        height={block.height}
        sizes="(min-width: 768px) 720px, 100vw"
        unoptimized={shouldSkipOptimization(block.src)}
        className="h-auto w-full rounded-sm border border-line bg-surface-raised"
      />
      {block.caption ? (
        <figcaption className="text-sm leading-6 text-muted">{block.caption}</figcaption>
      ) : null}
    </figure>
  );
}

export async function CodeBlockView({ block }: { block: CodeBlock }) {
  const html = await highlightCode({
    language: block.language,
    code: block.code,
    highlightLines: block.highlightLines,
  });

  return (
    <figure className="my-0 overflow-hidden rounded-sm border border-line bg-surface-raised">
      <figcaption className="flex items-center justify-between gap-3 border-b border-line px-4 py-2 font-mono text-xs text-muted">
        <span className="truncate">{block.filename ?? 'Código'}</span>
        <span className="shrink-0 tracking-widest uppercase">{block.language}</span>
      </figcaption>
      <div
        className="shiki-block overflow-x-auto p-4 text-[0.875rem] leading-6"
        // Shiki escapa el código y genera el HTML en el servidor.
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </figure>
  );
}

/**
 * Renderiza los bloques de una entrada. Elige el esquema por versión, omite los
 * bloques desconocidos y nunca lanza por contenido inválido: informa en el
 * registro del servidor y muestra un aviso neutro al lector.
 */
export async function ContentBlocks({
  blocks,
  schemaVersion,
}: {
  blocks: unknown[];
  schemaVersion: number;
}) {
  const document = toRenderableDocument(blocks, schemaVersion);

  for (const warning of document.warnings) {
    console.warn(`[content] ${warning}`);
  }

  if (!document.supported) {
    return (
      <p className="my-0 text-[1.0625rem] leading-8 text-ink-soft">
        Esta entrada usa un formato de contenido más reciente y todavía no se puede mostrar.
      </p>
    );
  }

  if (document.blocks.length === 0) {
    return (
      <p className="my-0 text-[1.0625rem] leading-8 text-ink-soft">
        No hay contenido disponible para esta entrada.
      </p>
    );
  }

  const headingIds = new Map<number, string>();
  const nextHeadingId = createHeadingIdGenerator();

  document.blocks.forEach((block, index) => {
    if (isKnownRichBlock(block) && block.type === 'heading') {
      headingIds.set(index, nextHeadingId(inlineText(block.spans)));
    }
  });

  const rendered = await Promise.all(
    document.blocks.map(async (block, index) => {
      if (!isKnownRichBlock(block)) {
        return null;
      }

      switch (block.type) {
        case 'paragraph':
          return <ParagraphBlockView key={index} block={block} />;
        case 'heading':
          return (
            <HeadingBlockView key={index} block={block} id={headingIds.get(index) ?? 'seccion'} />
          );
        case 'list':
          return <ListBlockView key={index} block={block} />;
        case 'quote':
          return <QuoteBlockView key={index} block={block} />;
        case 'code':
          return <CodeBlockView key={index} block={block} />;
        case 'image':
          return <ImageBlockView key={index} block={block} />;
        case 'callout':
          return <CalloutBlockView key={index} block={block} />;
      }
    }),
  );

  return <>{rendered}</>;
}
