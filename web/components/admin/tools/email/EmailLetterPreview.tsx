"use client";

import { useMemo, useState } from "react";
import {
  buildEmailPreviewDocument,
  isSafeEmailHtml,
  paintLetter,
  paintSafeLetter,
} from "@/lib/admin/email-html";
import type { EmailToken } from "@/lib/admin/email-tokens";
import {
  EMAIL_SAMPLE_TOKENS,
  EMAIL_TOKEN_LABEL,
} from "@/lib/admin/email-tokens";
import { HtmlObjectPreview } from "@/lib/html-object-preview";

type PreviewWidth = "list" | "telefon";

type EmailLetterPreviewProps = {
  subject: string;
  html: string;
  testTo: string;
  usedTokens: readonly EmailToken[];
};

function PreviewWidthToggle({
  value,
  onChange,
}: {
  value: PreviewWidth;
  onChange: (next: PreviewWidth) => void;
}) {
  return (
    <div className="mb-2 flex gap-1">
      {(["list", "telefon"] as const).map((option) => {
        const active = value === option;
        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={
              active
                ? "border border-ink bg-ink px-2 py-1 font-mono text-[10px] tracking-wide text-paper uppercase"
                : "border border-rule px-2 py-1 font-mono text-[10px] tracking-wide text-ink uppercase"
            }
          >
            {option === "list" ? "List" : "Telefón"}
          </button>
        );
      })}
    </div>
  );
}

export function EmailLetterPreview({
  subject,
  html,
  testTo,
  usedTokens,
}: EmailLetterPreviewProps) {
  const [previewWidth, setPreviewWidth] = useState<PreviewWidth>("list");

  const letterSubject =
    paintLetter(subject, EMAIL_SAMPLE_TOKENS) || "Bez predmetu";
  const safe = isSafeEmailHtml(html);
  const paintedBody = useMemo(
    () => (safe ? paintSafeLetter(html, EMAIL_SAMPLE_TOKENS) : ""),
    [html, safe],
  );
  const srcDoc = useMemo(
    () => (paintedBody ? buildEmailPreviewDocument(paintedBody) : ""),
    [paintedBody],
  );

  return (
    <div>
      <PreviewWidthToggle value={previewWidth} onChange={setPreviewWidth} />
      <article
        className={`relative overflow-hidden border border-rule bg-paper text-ink ${
          previewWidth === "telefon" ? "mx-auto max-w-[20rem]" : ""
        }`}
      >
        <span
          className="absolute inset-y-0 left-0 w-1.5 bg-sage"
          aria-hidden
        />
        <div className="border-b border-rule px-5 py-3 pl-6">
          <p className="font-mono text-[10px] tracking-[0.22em] text-sage uppercase">
            Obálka so vzorovými poľami
          </p>
          <p className="mt-3 text-sm">
            <span className="font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
              Od{" "}
            </span>
            SPST Knižnica
          </p>
          <p className="text-sm">
            <span className="font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
              Komu{" "}
            </span>
            {EMAIL_SAMPLE_TOKENS.BorrowerName}
            <span className="text-ink/60"> · {testTo || "bez adresy"}</span>
          </p>
          <h3 className="mt-3 font-display text-[1.45rem] leading-[1.05] tracking-tight">
            {letterSubject}
          </h3>
        </div>
        <div className="px-5 py-3 pl-6">
          {srcDoc ? (
            <HtmlObjectPreview
              html={srcDoc}
              title="Náhľad listu"
              className="h-72 w-full border-0 bg-paper"
            />
          ) : (
            <p className="text-sm text-[#8c3a2f]">
              Náhľad sa nenačíta, list obsahuje nepovolený obsah.
            </p>
          )}
          {usedTokens.length > 0 ? (
            <p className="mt-2 font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
              Dosadí sa:{" "}
              {usedTokens.map((token) => EMAIL_TOKEN_LABEL[token]).join(" · ")}
            </p>
          ) : null}
        </div>
      </article>
    </div>
  );
}
