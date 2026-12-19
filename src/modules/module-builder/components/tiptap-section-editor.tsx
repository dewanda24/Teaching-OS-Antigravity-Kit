"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Code2,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TiptapSectionContent } from "@/schemas/module";
import { cn } from "@/lib/utils";

interface TiptapSectionEditorProps {
  value: TiptapSectionContent;
  placeholder: string;
  onChange: (next: TiptapSectionContent) => void;
}

export function TiptapSectionEditor({
  value,
  placeholder,
  onChange,
}: TiptapSectionEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: value.doc,
    editorProps: {
      attributes: {
        class:
          "min-h-[320px] w-full rounded-b-lg bg-card px-4 py-3 text-sm leading-relaxed text-foreground focus:outline-none [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-base [&_h3]:font-semibold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-primary/40 [&_blockquote]:pl-3 [&_blockquote]:italic [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-xs [&_p.is-editor-empty:first-child::before]:pointer-events-none [&_p.is-editor-empty:first-child::before]:float-left [&_p.is-editor-empty:first-child::before]:h-0 [&_p.is-editor-empty:first-child::before]:text-muted-foreground [&_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]",
      },
    },
    onUpdate: ({ editor: current }) => {
      const doc = current.getJSON() as TiptapSectionContent["doc"];
      onChange({ format: "tiptap", doc });
    },
  });

  if (!editor) {
    return (
      <div className="min-h-[360px] rounded-lg border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
        Menyiapkan editor TipTap...
      </div>
    );
  }

  const tools = [
    {
      label: "Heading 2",
      icon: Heading2,
      active: editor.isActive("heading", { level: 2 }),
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: "Heading 3",
      icon: Heading3,
      active: editor.isActive("heading", { level: 3 }),
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      label: "Tebal",
      icon: Bold,
      active: editor.isActive("bold"),
      action: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "Miring",
      icon: Italic,
      active: editor.isActive("italic"),
      action: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "Daftar Poin",
      icon: List,
      active: editor.isActive("bulletList"),
      action: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: "Daftar Bernomor",
      icon: ListOrdered,
      active: editor.isActive("orderedList"),
      action: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: "Kutipan",
      icon: Quote,
      active: editor.isActive("blockquote"),
      action: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      label: "Blok Kode",
      icon: Code2,
      active: editor.isActive("codeBlock"),
      action: () => editor.chain().focus().toggleCodeBlock().run(),
    },
  ];

  return (
    <div className="rounded-lg border border-border bg-card shadow-xs">
      <div
        role="toolbar"
        aria-label="Alat format teks"
        className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/40 p-2"
      >
        {tools.map(({ label, icon: Icon, active, action }) => (
          <Button
            key={label}
            type="button"
            variant="ghost"
            size="sm"
            onClick={action}
            title={label}
            aria-label={label}
            aria-pressed={active}
            className={cn(
              "h-8 px-2",
              active && "bg-primary/10 text-primary hover:bg-primary/15"
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </Button>
        ))}

        <div className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 px-2"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title="Urungkan"
          aria-label="Urungkan"
        >
          <Undo2 className="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 px-2"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title="Ulangi"
          aria-label="Ulangi"
        >
          <Redo2 className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <EditorContent editor={editor} />
    </div>
  );
}
