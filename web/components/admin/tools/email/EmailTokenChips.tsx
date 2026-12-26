"use client";

import type { EmailToken } from "@/lib/admin/email-tokens";
import {
  EMAIL_SAMPLE_TOKENS,
  EMAIL_TOKEN_LABEL,
  EMAIL_TOKENS,
} from "@/lib/admin/email-tokens";

type EmailTokenChipsProps = {
  insertTarget: "subject" | "body";
  usedTokens: readonly EmailToken[];
  onInsert: (token: EmailToken) => void;
};

export function EmailTokenChips({
  insertTarget,
  usedTokens,
  onInsert,
}: EmailTokenChipsProps) {
  return (
    <div className="mb-3">
      <p className="mb-2 font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
        {insertTarget === "subject"
          ? "Vloží sa do predmetu"
          : "Vloží sa do listu"}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {EMAIL_TOKENS.map((token) => {
          const used = usedTokens.includes(token);
          return (
            <button
              key={token}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onInsert(token)}
              className={`border px-2 py-1 text-left hover:border-sage ${
                used ? "border-sage bg-sage/10" : "border-rule"
              }`}
            >
              <span className="block font-mono text-[10px] tracking-wide text-sage uppercase">
                {EMAIL_TOKEN_LABEL[token]}
              </span>
              <span className="block text-[11px] text-ink/70">
                {EMAIL_SAMPLE_TOKENS[token]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
