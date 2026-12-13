"use client";

import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { PAPER, SAGE, emailHref, hexColor } from "@/lib/admin/email-html";

function buttonStyle(background: string, color: string) {
  return `display:inline-block;padding:10px 18px;background-color:${hexColor(background, SAGE)};color:${hexColor(color, PAPER)};text-decoration:none;font-weight:700`;
}

function EmailButtonView({ node }: NodeViewProps) {
  return (
    <NodeViewWrapper data-email-button="true" style={{ margin: "16px 0" }}>
      <NodeViewContent
        data-email-button="true"
        style={{
          display: "inline-block",
          padding: "10px 18px",
          backgroundColor: hexColor(String(node.attrs.background ?? ""), SAGE),
          color: hexColor(String(node.attrs.color ?? ""), PAPER),
          textDecoration: "none",
          fontWeight: 700,
        }}
        onClick={(event) => event.preventDefault()}
      />
    </NodeViewWrapper>
  );
}

export const EmailButton = Node.create({
  name: "emailButton",
  group: "block",
  content: "inline*",
  defining: true,

  addAttributes() {
    return {
      href: { default: "{{CatalogUrl}}" },
      background: { default: SAGE },
      color: { default: PAPER },
    };
  },

  parseHTML() {
    return [
      {
        tag: "p[data-email-button]",
        priority: 60,
        contentElement: "a",
        getAttrs: (element) => {
          if (!(element instanceof HTMLElement)) return false;
          const anchor = element.querySelector("a");
          const style = anchor?.getAttribute("style") ?? "";
          return {
            href: anchor?.getAttribute("href") ?? "{{CatalogUrl}}",
            background: hexFrom(style, "background-color", SAGE),
            color: hexFrom(style, "color", PAPER),
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const href = emailHref(String(HTMLAttributes.href ?? "")) ?? "{{CatalogUrl}}";
    const background = hexColor(String(HTMLAttributes.background ?? ""), SAGE);
    const color = hexColor(String(HTMLAttributes.color ?? ""), PAPER);
    return [
      "p",
      { "data-email-button": "true", style: "margin:16px 0" },
      [
        "a",
        mergeAttributes({
          "data-email-button": "true",
          href,
          style: buttonStyle(background, color),
        }),
        0,
      ],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EmailButtonView);
  },
});

function hexFrom(style: string, prop: string, fallback: string): string {
  const match = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*(#[0-9a-fA-F]{6})`, "i").exec(style);
  return match?.[1]?.toLowerCase() ?? fallback;
}
