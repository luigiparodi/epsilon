'use client';

import Placeholder from '@tiptap/extension-placeholder';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect, useRef, useState } from 'react';
import { cx } from '@/lib/cx';
import type { ProseMirrorDoc } from '@/modules/content/editor';
import { normalizeLinkHref } from '@/modules/content/url-safety';

export type RichTextVariant = 'paragraph' | 'heading' | 'list' | 'quote' | 'inline';

const PLACEHOLDERS: Record<RichTextVariant, string> = {
  paragraph: 'Escribe un párrafo…',
  heading: 'Título de sección…',
  list: 'Primer elemento…',
  quote: 'Texto de la cita…',
  inline: 'Texto…',
};

function extensionsFor(variant: RichTextVariant, placeholder: string) {
  const lists = variant === 'list';

  return [
    StarterKit.configure({
      ...(variant === 'quote' ? {} : { blockquote: false }),
      ...(lists
        ? {}
        : {
            bulletList: false,
            orderedList: false,
            listItem: false,
            listKeymap: false,
          }),
      heading: variant === 'heading' ? { levels: [2, 3] } : false,
      codeBlock: false,
      horizontalRule: false,
      hardBreak: false,
      dropcursor: false,
      gapcursor: false,
      trailingNode: false,
      underline: false,
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        defaultProtocol: 'https',
        isAllowedUri: (url) => normalizeLinkHref(url) !== null,
      },
    }),
    Placeholder.configure({
      placeholder,
      showOnlyWhenEditable: true,
    }),
  ];
}

function ToolbarButton({
  label,
  active,
  disabled,
  onClick,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'inline-flex h-8 min-w-8 items-center justify-center rounded-xs border px-2 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        active
          ? 'border-accent bg-accent-soft text-accent-strong'
          : 'border-line bg-surface-raised text-muted hover:border-line-strong hover:text-ink',
      )}
    >
      {label}
    </button>
  );
}

export function RichTextEditor({
  variant,
  initialDoc,
  onChange,
  ariaLabel,
  placeholder,
  autoFocus = false,
}: {
  variant: RichTextVariant;
  initialDoc: ProseMirrorDoc;
  onChange: (doc: ProseMirrorDoc) => void;
  ariaLabel: string;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: extensionsFor(variant, placeholder ?? PLACEHOLDERS[variant]),
    content: initialDoc,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'editor-content',
        role: 'textbox',
        'aria-label': ariaLabel,
        'aria-multiline': 'true',
      },
      handleKeyDown(_view, event) {
        // Cada bloque de texto es un solo párrafo o encabezado canónico; la
        // tecla Enter no debe crear bloques internos que se perderían al guardar.
        if (event.key === 'Enter' && variant !== 'list') {
          event.preventDefault();
          return true;
        }

        return false;
      },
    },
    onUpdate({ editor: current }) {
      onChangeRef.current(current.getJSON() as unknown as ProseMirrorDoc);
    },
    onCreate({ editor: current }) {
      if (autoFocus) {
        current.commands.focus('end');
      }
    },
  });

  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current?.isActive('bold') ?? false,
      italic: current?.isActive('italic') ?? false,
      strike: current?.isActive('strike') ?? false,
      code: current?.isActive('code') ?? false,
      link: current?.isActive('link') ?? false,
      bulletList: current?.isActive('bulletList') ?? false,
      orderedList: current?.isActive('orderedList') ?? false,
      canUndo: current?.can().undo() ?? false,
      canRedo: current?.can().redo() ?? false,
    }),
  }) ?? {
    bold: false,
    italic: false,
    strike: false,
    code: false,
    link: false,
    bulletList: false,
    orderedList: false,
    canUndo: false,
    canRedo: false,
  };

  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState('');
  const [linkError, setLinkError] = useState('');

  function openLink() {
    const currentHref = editor?.getAttributes('link').href;
    setHref(typeof currentHref === 'string' ? currentHref : '');
    setLinkError('');
    setLinkOpen(true);
  }

  function applyLink() {
    const normalized = normalizeLinkHref(href);

    if (!normalized) {
      setLinkError('Usa una ruta como /blog o una URL http/https.');
      return;
    }

    editor?.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run();
    setLinkOpen(false);
    setLinkError('');
  }

  function removeLink() {
    editor?.chain().focus().extendMarkRange('link').unsetLink().run();
    setLinkOpen(false);
    setLinkError('');
  }

  return (
    <div className="rich-editor">
      <div
        role="toolbar"
        aria-label={`Formato de ${ariaLabel.toLowerCase()}`}
        className="flex flex-wrap items-center gap-1 border-b border-line pb-2"
      >
        <ToolbarButton
          label="Negrita"
          active={active.bold}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        />
        <ToolbarButton
          label="Cursiva"
          active={active.italic}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        />
        <ToolbarButton
          label="Tachado"
          active={active.strike}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleStrike().run()}
        />
        <ToolbarButton
          label="Código"
          active={active.code}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleCode().run()}
        />
        <ToolbarButton
          label="Enlace"
          active={active.link}
          disabled={!editor}
          onClick={openLink}
        />

        {variant === 'list' ? (
          <>
            <span className="mx-1 h-5 w-px bg-line" aria-hidden />
            <ToolbarButton
              label="Lista"
              active={active.bulletList}
              disabled={!editor}
              onClick={() => {
                if (!active.bulletList) {
                  editor?.chain().focus().toggleBulletList().run();
                }
              }}
            />
            <ToolbarButton
              label="Lista numerada"
              active={active.orderedList}
              disabled={!editor}
              onClick={() => {
                if (!active.orderedList) {
                  editor?.chain().focus().toggleOrderedList().run();
                }
              }}
            />
            <ToolbarButton
              label="Sangrar"
              disabled={!editor}
              onClick={() => editor?.chain().focus().sinkListItem('listItem').run()}
            />
            <ToolbarButton
              label="Desangrar"
              disabled={!editor}
              onClick={() => editor?.chain().focus().liftListItem('listItem').run()}
            />
          </>
        ) : null}

        <span className="mx-1 h-5 w-px bg-line" aria-hidden />
        <ToolbarButton
          label="Deshacer"
          disabled={!editor || !active.canUndo}
          onClick={() => editor?.chain().focus().undo().run()}
        />
        <ToolbarButton
          label="Rehacer"
          disabled={!editor || !active.canRedo}
          onClick={() => editor?.chain().focus().redo().run()}
        />
      </div>

      {linkOpen ? (
        <div className="mt-2 flex flex-wrap items-end gap-2 rounded-sm border border-line bg-surface p-2">
          <div className="flex min-w-48 flex-1 flex-col gap-1">
            <label htmlFor={`link-${ariaLabel}`} className="text-xs text-muted">
              Dirección del enlace
            </label>
            <input
              id={`link-${ariaLabel}`}
              value={href}
              onChange={(event) => setHref(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  applyLink();
                }

                if (event.key === 'Escape') {
                  setLinkOpen(false);
                }
              }}
              placeholder="/blog o https://ejemplo.com"
              className="h-9 rounded-xs border border-line bg-surface-raised px-2 text-sm focus:border-accent focus:ring-2 focus:ring-accent/15 focus-visible:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={applyLink}
            className="h-9 rounded-xs bg-ink px-3 text-xs font-medium text-surface hover:bg-accent-strong"
          >
            Aplicar
          </button>
          <button
            type="button"
            onClick={removeLink}
            className="h-9 rounded-xs border border-line px-3 text-xs text-muted hover:text-ink"
          >
            Quitar
          </button>
          {linkError ? <p className="text-xs text-danger">{linkError}</p> : null}
        </div>
      ) : null}

      <div className="pt-2">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
