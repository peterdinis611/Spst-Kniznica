"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useNotify } from "react-admin";
import TextField from "@mui/material/TextField";
import { adminHttp } from "@/lib/admin/http";
import {
  STARTER_HTML,
  isSafeEmailHtml,
  sanitizeEmailHtml,
} from "@/lib/admin/email-html";
import type { EmailToken } from "@/lib/admin/email-tokens";
import {
  EMAIL_SAMPLE_TOKENS,
  EMAIL_TOKENS,
} from "@/lib/admin/email-tokens";
import type { EmailTipTapHandle } from "@/components/admin/tools/EmailTipTap";
import {
  EmailTipTap,
} from "@/components/admin/tools/EmailTipTap";
import { ToolCard } from "@/components/admin/tools/ToolShell";
import { EmailLetterPreview } from "@/components/admin/tools/email/EmailLetterPreview";
import { EmailTemplatePicker } from "@/components/admin/tools/email/EmailTemplatePicker";
import { EmailTemplateToolbar } from "@/components/admin/tools/email/EmailTemplateToolbar";
import {
  EmailTestSend,
  emailFieldSx,
} from "@/components/admin/tools/email/EmailTestSend";
import { EmailTokenChips } from "@/components/admin/tools/email/EmailTokenChips";

type EmailTemplate = {
  id: string;
  key: string;
  name: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string | null;
  updatedAt: string;
};

function markOf(name: string, subject: string, text: string, html: string) {
  return `${name}\n${subject}\n${text}\n${html}`;
}

export function EmailTemplateEditor({ onSent }: { onSent?: () => void }) {
  const notify = useNotify();
  const tiptapRef = useRef<EmailTipTapHandle>(null);
  const subjectInputRef = useRef<HTMLInputElement>(null);
  const [insertTarget, setInsertTarget] = useState<"subject" | "body">("body");
  const nameRef = useRef("");
  const subjectRef = useRef("Ahoj {{BorrowerName}}");
  const idRef = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<EmailTemplate[]>([]);
  const [id, setId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("Ahoj {{BorrowerName}}");
  const [html, setHtml] = useState(STARTER_HTML);
  const [plain, setPlain] = useState(
    "kniha „{{BookTitle}}“ ťa čaká.\n\nOtvoriť katalóg",
  );
  const [seed, setSeed] = useState({ key: "draft", html: STARTER_HTML });
  const [testTo, setTestTo] = useState("test@spst.sk");
  const [savedMark, setSavedMark] = useState("");

  useEffect(() => {
    nameRef.current = name;
    subjectRef.current = subject;
    idRef.current = id;
  }, [name, subject, id]);

  const mark = markOf(name, subject, plain, html);
  const dirty = id !== null && mark !== savedMark;

  const load = useCallback(async () => {
    const next = await adminHttp<EmailTemplate[]>(
      "/api/emails/templates/custom",
    );
    setItems(next);
    return next;
  }, []);

  useEffect(() => {
    void load().catch((err: unknown) => {
      notify(
        err instanceof Error ? err.message : "Šablóny sa nepodarilo načítať",
        { type: "error" },
      );
    });
  }, [load, notify]);

  const onEditorChange = useCallback(
    (nextHtml: string, nextText: string, baseline: boolean) => {
      const text = nextText.trim();
      // Keep TipTap markup in state; sanitize at save / preview boundaries.
      setHtml((prev) => (prev === nextHtml ? prev : nextHtml));
      setPlain((prev) => (prev === text ? prev : text));
      if (baseline && idRef.current) {
        setSavedMark(
          markOf(nameRef.current, subjectRef.current, text, nextHtml),
        );
      }
    },
    [],
  );

  function openTemplate(item: EmailTemplate) {
    const nextHtml = sanitizeEmailHtml(item.bodyHtml?.trim() || "<p></p>");
    setId(item.id);
    setName(item.name);
    setSubject(item.subject);
    setHtml(nextHtml);
    setPlain(item.bodyText);
    setSeed({ key: item.id, html: nextHtml });
  }

  function startNew() {
    setId(null);
    setName("");
    setSubject("Ahoj {{BorrowerName}}");
    setHtml(STARTER_HTML);
    setPlain("kniha „{{BookTitle}}“ ťa čaká.\n\nOtvoriť katalóg");
    setSavedMark("");
    setSeed({ key: `new-${Date.now()}`, html: STARTER_HTML });
  }

  async function save() {
    if (!name.trim() || !subject.trim() || !plain.trim()) {
      notify("Vyplň názov, predmet a text listu", { type: "warning" });
      return null;
    }
    const cleaned = sanitizeEmailHtml(html);
    if (!isSafeEmailHtml(cleaned) || !cleaned.trim()) {
      notify("List obsahuje nepovolený obsah (skript, iframe, štýl).", {
        type: "warning",
      });
      return null;
    }
    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        subject: subject.trim(),
        bodyText: plain,
        bodyHtml: cleaned,
      };
      const saved = id
        ? await adminHttp<EmailTemplate>(
            `/api/emails/templates/custom/${id}`,
            { method: "PUT" },
            payload,
          )
        : await adminHttp<EmailTemplate>(
            "/api/emails/templates/custom",
            { method: "POST" },
            payload,
          );
      const nextHtml = sanitizeEmailHtml(saved.bodyHtml?.trim() || cleaned);
      setId(saved.id);
      setName(saved.name);
      setSubject(saved.subject);
      setHtml(nextHtml);
      setPlain(saved.bodyText);
      setSavedMark(
        markOf(saved.name, saved.subject, saved.bodyText, nextHtml),
      );
      setSeed({ key: `${saved.id}-saved`, html: nextHtml });
      await load();
      notify("Šablóna uložená", { type: "success" });
      return saved;
    } catch (err) {
      notify(err instanceof Error ? err.message : "Uloženie zlyhalo", {
        type: "error",
      });
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!id) return;
    setBusy(true);
    try {
      await adminHttp(`/api/emails/templates/custom/${id}`, {
        method: "DELETE",
      });
      startNew();
      await load();
      notify("Šablóna zmazaná", { type: "success" });
    } catch (err) {
      notify(err instanceof Error ? err.message : "Mazanie zlyhalo", {
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    const saved = dirty || !id ? await save() : { id };
    if (!saved) return;
    if (!testTo.trim()) {
      notify("Vyplň príjemcu skúšky", { type: "warning" });
      return;
    }
    setBusy(true);
    try {
      await adminHttp(
        `/api/emails/templates/custom/${saved.id}/send`,
        { method: "POST" },
        {
          to: testTo.trim(),
          toName: EMAIL_SAMPLE_TOKENS.BorrowerName,
          tokens: EMAIL_SAMPLE_TOKENS,
        },
      );
      notify("Skúšobný e-mail odoslaný", { type: "success" });
      onSent?.();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Odoslanie skúšky zlyhalo",
        { type: "error" },
      );
    } finally {
      setBusy(false);
    }
  }

  function insertToken(token: EmailToken) {
    const chip = `{{${token}}}`;
    const field = subjectInputRef.current;
    if (insertTarget === "subject" && field) {
      const start = field.selectionStart ?? subject.length;
      const end = field.selectionEnd ?? start;
      const next = subject.slice(0, start) + chip + subject.slice(end);
      setSubject(next);
      const caret = start + chip.length;
      requestAnimationFrame(() => {
        field.focus();
        field.setSelectionRange(caret, caret);
      });
      return;
    }
    tiptapRef.current?.insertText(chip);
  }

  const status = id === null ? "Koncept" : dirty ? "Neuložené zmeny" : "Uložené";
  const usedTokens = EMAIL_TOKENS.filter(
    (token) =>
      subject.includes(`{{${token}}}`) || html.includes(`{{${token}}}`),
  );

  return (
    <ToolCard title="Vlastná šablóna">
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        Označ text v liste a nad ním sa objaví lišta s rezom, farbou a odkazom.
        Pole sa vloží tam, kde práve píšeš — do predmetu alebo do listu.
      </p>

      <EmailTemplatePicker
        items={items}
        activeId={id}
        onNew={startNew}
        onOpen={(templateId) => {
          const item = items.find((row) => row.id === templateId);
          if (item) openTemplate(item);
        }}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(16rem,0.8fr)]">
        <div>
          <EmailTokenChips
            insertTarget={insertTarget}
            usedTokens={usedTokens}
            onInsert={insertToken}
          />
          <TextField
            size="small"
            fullWidth
            label="Názov"
            value={name}
            onChange={(e) => setName(e.target.value)}
            sx={emailFieldSx}
          />
          <TextField
            size="small"
            fullWidth
            label="Predmet"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            onFocus={() => setInsertTarget("subject")}
            inputRef={subjectInputRef}
            sx={{ mt: 2, mb: 2, ...emailFieldSx }}
          />
          <EmailTipTap
            ref={tiptapRef}
            key={seed.key}
            initialHtml={seed.html}
            onChange={onEditorChange}
            onBodyFocus={() => setInsertTarget("body")}
          />
          <p className="mt-2 flex items-center justify-between font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
            <span className={dirty || id === null ? "text-sage" : undefined}>
              {status}
            </span>
            <span>{plain.length} znakov</span>
          </p>
          <EmailTemplateToolbar
            busy={busy}
            canDelete={Boolean(id)}
            onSave={() => void save()}
            onDelete={() => void remove()}
          />
        </div>

        <aside className="lg:sticky lg:top-4">
          <EmailLetterPreview
            subject={subject}
            html={html}
            testTo={testTo}
            usedTokens={usedTokens}
          />
          <EmailTestSend
            busy={busy}
            testTo={testTo}
            onChange={setTestTo}
            onSend={() => void sendTest()}
          />
        </aside>
      </div>
    </ToolCard>
  );
}
