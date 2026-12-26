"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { BackgroundColor, Color, TextStyle } from "@tiptap/extension-text-style";
import { EmailButton } from "@/components/admin/tools/email-button-node";
import {
  INK,
  PAPER,
  SAGE,
  SWATCHES,
  emailHref,
  hexColor,
} from "@/lib/admin/email-html";

const tool =
  "border border-rule px-2 py-1 font-mono text-[10px] tracking-wide text-ink uppercase hover:border-sage disabled:opacity-30";
const toolOn = "border border-ink bg-ink px-2 py-1 font-mono text-[10px] tracking-wide text-paper uppercase";

export type EmailTipTapHandle = {
  insertText: (text: string) => void;
};

export const EmailTipTap = forwardRef<
  EmailTipTapHandle,
  {
    initialHtml: string;
    onChange: (html: string, text: string, baseline: boolean) => void;
    onBodyFocus?: () => void;
  }
>(function EmailTipTap({ initialHtml, onChange, onBodyFocus }, ref) {
  const onChangeRef = useRef(onChange);
  const onBodyFocusRef = useRef(onBodyFocus);
  useEffect(() => {
    onChangeRef.current = onChange;
    onBodyFocusRef.current = onBodyFocus;
  }, [onChange, onBodyFocus]);
  const [linkDraft, setLinkDraft] = useState("{{CatalogUrl}}");

  const extensions = useMemo(
    () => [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: {
          openOnClick: false,
          autolink: false,
          linkOnPaste: false,
          HTMLAttributes: {},
          isAllowedUri: (url) => emailHref(url) !== null,
        },
      }),
      TextStyle,
      Color,
      BackgroundColor,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      EmailButton,
    ],
    [],
  );

  const editorProps = useMemo(
    () => ({
      attributes: {
        class: "min-h-64 px-4 py-4 outline-none",
        "aria-label": "Text listu",
      },
      handleDOMEvents: {
        focus: () => {
          onBodyFocusRef.current?.();
          return false;
        },
      },
    }),
    [],
  );

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    extensions,
    content: initialHtml,
    editorProps,
    onCreate: ({ editor: instance }) => {
      onChangeRef.current(instance.getHTML(), instance.getText(), true);
    },
    onUpdate: ({ editor: instance }) => {
      onChangeRef.current(instance.getHTML(), instance.getText(), false);
    },
  });

  useImperativeHandle(ref, () => ({
    insertText: (text: string) => {
      editor?.chain().focus().insertContent(text).run();
    },
  }), [editor]);

  const activeHref = editor?.isActive("link") ? String(editor.getAttributes("link").href ?? "") : "";

  useEffect(() => {
    if (activeHref) setLinkDraft(activeHref);
  }, [activeHref]);

  if (!editor) {
    return <div className="min-h-52 border border-rule bg-paper" />;
  }

  const buttonActive = editor.isActive("emailButton");
  const buttonAttrs = editor.getAttributes("emailButton") as {
    href?: string;
    background?: string;
    color?: string;
  };

  function run(action: () => boolean) {
    action();
  }

  return (
    <div className="border border-rule bg-paper text-ink">
      <div className="flex flex-wrap gap-1 border-b border-rule px-2 py-2">
        <Tool
          on={editor.isActive("bold")}
          onClick={() => run(() => editor.chain().focus().toggleBold().run())}
        >
          Tučné
        </Tool>
        <Tool
          on={editor.isActive("italic")}
          onClick={() => run(() => editor.chain().focus().toggleItalic().run())}
        >
          Kurzíva
        </Tool>
        <Tool
          on={editor.isActive("heading", { level: 2 })}
          onClick={() => run(() => editor.chain().focus().toggleHeading({ level: 2 }).run())}
        >
          Nadpis
        </Tool>
        <Tool
          on={editor.isActive("heading", { level: 3 })}
          onClick={() => run(() => editor.chain().focus().toggleHeading({ level: 3 }).run())}
        >
          Podnadpis
        </Tool>
        <Tool
          on={editor.isActive("bulletList")}
          onClick={() => run(() => editor.chain().focus().toggleBulletList().run())}
        >
          Zoznam
        </Tool>
        <Tool
          on={editor.isActive({ textAlign: "left" })}
          onClick={() => run(() => editor.chain().focus().setTextAlign("left").run())}
        >
          Ľavo
        </Tool>
        <Tool
          on={editor.isActive({ textAlign: "center" })}
          onClick={() => run(() => editor.chain().focus().setTextAlign("center").run())}
        >
          Stred
        </Tool>
        <Tool
          on={editor.isActive({ textAlign: "right" })}
          onClick={() => run(() => editor.chain().focus().setTextAlign("right").run())}
        >
          Vpravo
        </Tool>
        <Tool onClick={() => run(() => editor.chain().focus().setHorizontalRule().run())}>
          Čiara
        </Tool>
        <Tool
          on={buttonActive}
          onClick={() =>
            run(() =>
              editor
                .chain()
                .focus()
                .insertContent({
                  type: "emailButton",
                  attrs: { href: "{{CatalogUrl}}", background: SAGE, color: PAPER },
                  content: [{ type: "text", text: "Otvoriť katalóg" }],
                })
                .run(),
            )
          }
        >
          Tlačidlo
        </Tool>
        <Tool
          disabled={!editor.can().undo()}
          onClick={() => run(() => editor.chain().focus().undo().run())}
        >
          Späť
        </Tool>
        <Tool
          disabled={!editor.can().redo()}
          onClick={() => run(() => editor.chain().focus().redo().run())}
        >
          Vpred
        </Tool>
      </div>

      {buttonActive ? (
        <div className="flex flex-wrap items-end gap-3 border-b border-rule px-2 py-2">
          <label className="min-w-48 flex-1">
            <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              Adresa tlačidla
            </span>
            <input
              value={String(buttonAttrs.href ?? "")}
              onChange={(event) =>
                editor.commands.updateAttributes("emailButton", { href: event.target.value })
              }
              className="mt-1 w-full border border-rule bg-transparent px-2 py-1 text-sm outline-none focus:border-sage"
            />
          </label>
          <Swatches
            label="Podklad tlačidla"
            value={String(buttonAttrs.background ?? SAGE)}
            onPick={(background) => editor.commands.updateAttributes("emailButton", { background })}
          />
          <Swatches
            label="Text tlačidla"
            value={String(buttonAttrs.color ?? PAPER)}
            onPick={(color) => editor.commands.updateAttributes("emailButton", { color })}
          />
        </div>
      ) : null}

      <div className="relative">
        {editor.isEmpty ? (
          <p className="pointer-events-none absolute top-4 left-4 font-display text-2xl text-ink/25">
            Začni písať list…
          </p>
        ) : null}
        <EditorContent
          editor={editor}
          className="[&_.ProseMirror]:min-h-64 [&_.ProseMirror_h2]:mt-1 [&_.ProseMirror_h2]:mb-2 [&_.ProseMirror_h2]:font-display [&_.ProseMirror_h2]:text-2xl [&_.ProseMirror_h2]:leading-tight [&_.ProseMirror_h3]:mt-1 [&_.ProseMirror_h3]:mb-2 [&_.ProseMirror_h3]:font-display [&_.ProseMirror_h3]:text-xl [&_.ProseMirror_ol]:mb-3 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-5 [&_.ProseMirror_p]:mb-3 [&_.ProseMirror_ul]:mb-3 [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-5 [&_a]:underline"
        />
      </div>

      <BubbleMenu
        editor={editor}
        pluginKey="emailFormat"
        appendTo={() => document.body}
        shouldShow={({ editor: current, from, to }) =>
          !current.isActive("emailButton") && (from !== to || current.isActive("link"))
        }
        options={{ strategy: "fixed", placement: "top", offset: 8 }}
        className="z-[80] flex max-w-[22rem] flex-wrap items-center gap-1 border border-ink bg-paper px-1.5 py-1.5 text-ink shadow-[4px_4px_0_0_#5f7d5b]"
      >
        <Tool
          on={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          Tučné
        </Tool>
        <Tool
          on={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          Kurzíva
        </Tool>
        <Swatches
          label="Farba"
          value={String(editor.getAttributes("textStyle").color ?? "")}
          onPick={(color) => editor.chain().focus().setColor(color).run()}
        />
        <label className="flex min-w-36 items-center gap-1">
          <span className="sr-only">Odkaz</span>
          <input
            value={linkDraft}
            onChange={(event) => setLinkDraft(event.target.value)}
            placeholder="https:// alebo {{CatalogUrl}}"
            className="w-36 border border-rule bg-transparent px-2 py-1 text-xs outline-none focus:border-sage"
          />
        </label>
        <button
          type="button"
          className={tool}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            const href = emailHref(linkDraft);
            if (!href) return;
            editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
          }}
        >
          Odkaz
        </button>
        {editor.isActive("link") ? (
          <button
            type="button"
            className={tool}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => editor.chain().focus().unsetLink().run()}
          >
            Zrušiť
          </button>
        ) : null}
      </BubbleMenu>
    </div>
  );
});

function Tool({
  children,
  on,
  disabled,
  onClick,
}: {
  children: string;
  on?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={on ? toolOn : tool}
    >
      {children}
    </button>
  );
}

function Swatches({
  label,
  value,
  onPick,
}: {
  label: string;
  value: string;
  onPick: (color: string) => void;
}) {
  const current = hexColor(value, "");
  return (
    <div>
      <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">{label}</p>
      <div className="mt-1 flex items-center gap-1">
        {SWATCHES.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`${label} ${color}`}
            aria-pressed={current === color}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(color)}
            className="h-5 w-5 border"
            style={{
              background: color,
              borderColor: current === color ? INK : "#d9d0c2",
            }}
          />
        ))}
        <input
          type="color"
          aria-label={`${label}, vlastná`}
          value={current || INK}
          onChange={(event) => onPick(event.target.value)}
          className="h-5 w-7 cursor-pointer border border-rule bg-transparent p-0"
        />
      </div>
    </div>
  );
}
