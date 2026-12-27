'use client';

import { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Undo2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

function ToolBtn({
  active,
  onClick,
  label,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        'flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition',
        active
          ? 'bg-[#202024] text-white'
          : 'text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]',
      )}
    >
      {children}
    </button>
  );
}

export function TiptapDescriptionEditor({
  value,
  onChange,
  placeholder = 'Write a compelling garment description, styling notes, and care instructions…',
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value || '',
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
    editorProps: {
      attributes: {
        class:
          'min-h-[150px] px-4 py-3 text-[13.5px] leading-relaxed text-[var(--admin-text-primary)] outline-none',
        'data-placeholder': placeholder,
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    if ((value || '') !== editor.getHTML()) {
      editor.commands.setContent(value || '', { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) return null;

  const text = editor.getText().trim();
  const words = text ? text.split(/\s+/).length : 0;

  return (
    <div className="overflow-hidden rounded-[12px] border border-[var(--admin-border)] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--admin-divider)] bg-[var(--admin-surface-secondary)]/55 px-2.5 py-1.5">
        <div className="flex items-center gap-1">
          <ToolBtn
            label="Heading"
            active={editor.isActive('heading', { level: 2 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            <Heading2 className="h-4 w-4" />
          </ToolBtn>
          <ToolBtn
            label="Bold"
            active={editor.isActive('bold')}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold className="h-4 w-4" />
          </ToolBtn>
          <ToolBtn
            label="Italic"
            active={editor.isActive('italic')}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic className="h-4 w-4" />
          </ToolBtn>
          <ToolBtn
            label="Bullet list"
            active={editor.isActive('bulletList')}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List className="h-4 w-4" />
          </ToolBtn>
          <ToolBtn
            label="Numbered list"
            active={editor.isActive('orderedList')}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="h-4 w-4" />
          </ToolBtn>
        </div>
        <div className="flex items-center gap-1">
          <ToolBtn label="Undo" onClick={() => editor.chain().focus().undo().run()}>
            <Undo2 className="h-3.5 w-3.5" />
          </ToolBtn>
          <ToolBtn label="Redo" onClick={() => editor.chain().focus().redo().run()}>
            <Redo2 className="h-3.5 w-3.5" />
          </ToolBtn>
        </div>
      </div>

      <EditorContent editor={editor} />

      <div className="flex items-center justify-between border-t border-[var(--admin-divider)] bg-[var(--admin-surface-secondary)]/35 px-3.5 py-1.5 text-[11px] text-[var(--admin-text-muted)]">
        <span>Tiptap rich text editor · HTML sanitized server-side</span>
        <span className="admin-tabular">
          {words} words · {text.length} chars
        </span>
      </div>
    </div>
  );
}
