/** Client-only rich text controls for the protected Blog editor. */
import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import ImageExtension from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
}

export function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      ImageExtension,
      Table.configure({ resizable: false }),
      TableRow,
      TableCell,
      TableHeader,
    ],
    content: value,
    immediatelyRender: false,
    onUpdate: ({ editor: currentEditor }) => onChange(currentEditor.getHTML()),
  });

  useEffect(() => {
    if (editor && editor.getHTML() !== value) {
      activeEditor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [activeEditor, value]);

  if (!editor) {
    return <div className="min-h-64 rounded-lg border bg-muted/30" aria-hidden="true" />;
  }
  const activeEditor = editor;

  const toolbarButton = (active: boolean) =>
    cn("h-8 px-2.5 text-xs", active && "bg-primary/10 text-primary");

  function addLink() {
    const raw = window.prompt("Paste a secure link (https://…)");
    if (!raw) return;
    try {
      const url = new URL(raw.trim());
      if (url.protocol !== "https:") throw new Error("Use an HTTPS link.");
      activeEditor.chain().focus().setLink({ href: url.toString(), target: "_blank", rel: "noopener noreferrer" }).run();
    } catch {
      toast.error("Please enter a valid HTTPS link.");
    }
  }

  function addImage() {
    const raw = window.prompt("Paste a public HTTPS image link");
    if (!raw) return;
    try {
      const url = new URL(raw.trim());
      if (url.protocol !== "https:") throw new Error("Use an HTTPS image link.");
      activeEditor.chain().focus().setImage({ src: url.toString(), alt: "" }).run();
    } catch {
      toast.error("Please enter a valid HTTPS image link.");
    }
  }

  return (
    <div className="rounded-lg border">
      <div className="flex flex-wrap items-center gap-1 border-b bg-muted/30 p-2" role="toolbar" aria-label="Formatting">
        <Button type="button" size="sm" variant="ghost" className={toolbarButton(activeEditor.isActive("heading", { level: 1 }))} onClick={() => activeEditor.chain().focus().toggleHeading({ level: 1 }).run()}>H1</Button>
        <Button type="button" size="sm" variant="ghost" className={toolbarButton(activeEditor.isActive("heading", { level: 2 }))} onClick={() => activeEditor.chain().focus().toggleHeading({ level: 2 }).run()}>H2</Button>
        <Button type="button" size="sm" variant="ghost" className={toolbarButton(activeEditor.isActive("heading", { level: 3 }))} onClick={() => activeEditor.chain().focus().toggleHeading({ level: 3 }).run()}>H3</Button>
        <Button type="button" size="sm" variant="ghost" className={toolbarButton(activeEditor.isActive("paragraph"))} onClick={() => activeEditor.chain().focus().setParagraph().run()}>Paragraph</Button>
        <Button type="button" size="sm" variant="ghost" aria-label="Bold" aria-pressed={activeEditor.isActive("bold")} className={toolbarButton(activeEditor.isActive("bold"))} onClick={() => activeEditor.chain().focus().toggleBold().run()}><strong>B</strong></Button>
        <Button type="button" size="sm" variant="ghost" aria-label="Italic" aria-pressed={activeEditor.isActive("italic")} className={toolbarButton(activeEditor.isActive("italic"))} onClick={() => activeEditor.chain().focus().toggleItalic().run()}><em>I</em></Button>
        <Button type="button" size="sm" variant="ghost" aria-pressed={activeEditor.isActive("bulletList")} className={toolbarButton(activeEditor.isActive("bulletList"))} onClick={() => activeEditor.chain().focus().toggleBulletList().run()}>Bullets</Button>
        <Button type="button" size="sm" variant="ghost" aria-pressed={activeEditor.isActive("orderedList")} className={toolbarButton(activeEditor.isActive("orderedList"))} onClick={() => activeEditor.chain().focus().toggleOrderedList().run()}>Numbered</Button>
        <Button type="button" size="sm" variant="ghost" className={toolbarButton(activeEditor.isActive("link"))} onClick={addLink}>Link</Button>
        {activeEditor.isActive("link") ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => activeEditor.chain().focus().unsetLink().run()}>Unlink</Button>
        ) : null}
        <Button type="button" size="sm" variant="ghost" onClick={() => activeEditor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>Table</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => activeEditor.chain().focus().deleteTable().run()}>Remove table</Button>
        <Button type="button" size="sm" variant="ghost" onClick={addImage}>Image</Button>
      </div>
      <EditorContent
        editor={activeEditor}
        className="blog-content min-h-64 px-4 py-3 [&_h1]:text-2xl [&_h2]:text-xl [&_h3]:text-lg [&_img]:mx-auto [&_img]:max-h-[520px] [&_img]:w-auto [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:bg-muted/50 [&_th]:px-2 [&_th]:py-1 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-accent [&_a]:underline"
      />
    </div>
  );
}