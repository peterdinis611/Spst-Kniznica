"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { adminHttp } from "@/lib/admin/http";
import { STARTER_HTML, isSafeEmailHtml, paintLetter } from "@/lib/admin/email-html";
import { EmailTipTap, type EmailTipTapHandle } from "@/components/admin/tools/EmailTipTap";
import { ToolCard } from "@/components/admin/tools/ToolShell";

type EmailTemplate = {
  id: string;
  key: string;
  name: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string | null;
  updatedAt: string;
};

const TOKENS = [
  "BorrowerName",
  "BookTitle",
  "DueDate",
  "BorrowedAt",
  "ReturnedAt",
  "CatalogUrl",
  "MyLibraryUrl",
] as const;

const SAMPLE: Record<(typeof TOKENS)[number], string> = {
  BorrowerName: "Eva Horváthová",
  BookTitle: "Básne",
  DueDate: "20. 12. 2026",
  BorrowedAt: "6. 12. 2026",
  ReturnedAt: "18. 12. 2026",
  CatalogUrl: "https://kniznica.skola.sk/books",
  MyLibraryUrl: "https://kniznica.skola.sk/bookings",
};

const fieldSx = { "& .MuiOutlinedInput-root": { borderRadius: 0 } };

function markOf(name: string, subject: string, text: string, html: string) {
  return `${name}\n${subject}\n${text}\n${html}`;
}

export function EmailTemplateEditor({ onSent }: { onSent?: () => void }) {
  const notify = useNotify();
  const tiptapRef = useRef<EmailTipTapHandle>(null);
  const nameRef = useRef("");
  const subjectRef = useRef("Ahoj {{BorrowerName}}");
  const idRef = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<EmailTemplate[]>([]);
  const [id, setId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("Ahoj {{BorrowerName}}");
  const [html, setHtml] = useState(STARTER_HTML);
  const [plain, setPlain] = useState("kniha „{{BookTitle}}“ ťa čaká.\n\nOtvoriť katalóg");
  const [seed, setSeed] = useState({ key: "draft", html: STARTER_HTML });
  const [testTo, setTestTo] = useState("test@spst.sk");
  const [savedMark, setSavedMark] = useState("");

  nameRef.current = name;
  subjectRef.current = subject;
  idRef.current = id;

  const mark = markOf(name, subject, plain, html);
  const dirty = id !== null && mark !== savedMark;

  const load = useCallback(async () => {
    const next = await adminHttp<EmailTemplate[]>("/api/emails/templates/custom");
    setItems(next);
    return next;
  }, []);

  useEffect(() => {
    void load().catch((err: unknown) => {
      notify(err instanceof Error ? err.message : "Šablóny sa nepodarilo načítať", {
        type: "error",
      });
    });
  }, [load, notify]);

  function onEditorChange(nextHtml: string, nextText: string, baseline: boolean) {
    const text = nextText.trim();
    setHtml(nextHtml);
    setPlain(text);
    if (baseline && idRef.current) {
      setSavedMark(markOf(nameRef.current, subjectRef.current, text, nextHtml));
    }
  }

  function openTemplate(item: EmailTemplate) {
    const nextHtml = item.bodyHtml?.trim() || "<p></p>";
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
    if (!isSafeEmailHtml(html)) {
      notify("List obsahuje nepovolený obsah (skript, iframe, štýl).", { type: "warning" });
      return null;
    }
    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        subject: subject.trim(),
        bodyText: plain,
        bodyHtml: html,
      };
      const saved = id
        ? await adminHttp<EmailTemplate>(
            `/api/emails/templates/custom/${id}`,
            { method: "PUT" },
            payload,
          )
        : await adminHttp<EmailTemplate>("/api/emails/templates/custom", { method: "POST" }, payload);
      const nextHtml = saved.bodyHtml?.trim() || html;
      setId(saved.id);
      setName(saved.name);
      setSubject(saved.subject);
      setHtml(nextHtml);
      setPlain(saved.bodyText);
      setSavedMark(markOf(saved.name, saved.subject, saved.bodyText, nextHtml));
      setSeed({ key: `${saved.id}-saved`, html: nextHtml });
      await load();
      notify("Šablóna uložená", { type: "success" });
      return saved;
    } catch (err) {
      notify(err instanceof Error ? err.message : "Uloženie zlyhalo", { type: "error" });
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!id) return;
    setBusy(true);
    try {
      await adminHttp(`/api/emails/templates/custom/${id}`, { method: "DELETE" });
      startNew();
      await load();
      notify("Šablóna zmazaná", { type: "success" });
    } catch (err) {
      notify(err instanceof Error ? err.message : "Mazanie zlyhalo", { type: "error" });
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
        { to: testTo.trim(), toName: SAMPLE.BorrowerName, tokens: SAMPLE },
      );
      notify("Skúšobný e-mail odoslaný", { type: "success" });
      onSent?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Odoslanie skúšky zlyhalo", {
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  const letterSubject = paintLetter(subject, SAMPLE) || "Bez predmetu";
  const previewHtml = isSafeEmailHtml(html) ? paintLetter(html, SAMPLE) : "";

  return (
    <ToolCard title="Vlastná šablóna">
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        List píšeš v TipTap editore. Označ text a nastav rez, farbu, zarovnanie alebo
        odkaz. Polia{" "}
        <span className="font-mono text-sage">{`{{BookTitle}}`}</span> sa dosadia pri
        odoslaní. Server odmietne skript.
      </p>

      <div className="mb-4 flex flex-wrap gap-2">
        <Button
          size="small"
          variant={id ? "outlined" : "contained"}
          color="secondary"
          onClick={startNew}
          sx={{ borderRadius: 0 }}
        >
          Nová
        </Button>
        {items.map((item) => (
          <Button
            key={item.id}
            size="small"
            variant={item.id === id ? "contained" : "outlined"}
            color="secondary"
            onClick={() => openTemplate(item)}
            sx={{ borderRadius: 0 }}
          >
            {item.name}
          </Button>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(16rem,0.8fr)]">
        <div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {TOKENS.map((token) => (
              <button
                key={token}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => tiptapRef.current?.insertText(`{{${token}}}`)}
                className="border border-rule px-2 py-1 font-mono text-[10px] tracking-wide text-sage uppercase hover:bg-sage hover:text-paper"
              >
                {token}
              </button>
            ))}
          </div>
          <TextField
            size="small"
            fullWidth
            label="Názov"
            value={name}
            onChange={(e) => setName(e.target.value)}
            sx={fieldSx}
          />
          <TextField
            size="small"
            fullWidth
            label="Predmet"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            sx={{ mt: 2, mb: 2, ...fieldSx }}
          />
          <EmailTipTap
            ref={tiptapRef}
            key={seed.key}
            initialHtml={seed.html}
            onChange={onEditorChange}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="contained"
              color="secondary"
              disabled={busy}
              onClick={() => void save()}
              sx={{ borderRadius: 0 }}
            >
              Uložiť
            </Button>
            <Button
              variant="outlined"
              color="error"
              disabled={busy || !id}
              onClick={() => void remove()}
              sx={{ borderRadius: 0 }}
            >
              Zmazať
            </Button>
          </div>
        </div>

        <aside className="lg:sticky lg:top-4">
          <article className="relative overflow-hidden border border-rule bg-paper text-ink">
            <span className="absolute inset-y-0 left-0 w-1.5 bg-sage" aria-hidden />
            <div className="px-5 py-4 pl-6">
              <p className="font-mono text-[10px] tracking-[0.22em] text-sage uppercase">
                List so vzorovými poľami
              </p>
              <h3 className="mt-3 font-display text-[1.65rem] leading-[1.05] tracking-tight">
                {letterSubject}
              </h3>
              {previewHtml ? (
                <iframe
                  title="Náhľad listu"
                  sandbox=""
                  srcDoc={`<!doctype html><html><body style="margin:16px 0 0;background:#f7f3ea;color:#0e1a24;font-family:Georgia,'Iowan Old Style',serif;font-size:15px;line-height:1.5">${previewHtml}</body></html>`}
                  className="mt-3 h-64 w-full border-0 bg-paper"
                />
              ) : (
                <p className="mt-4 text-sm text-[#8c3a2f]">Náhľad sa nenačíta, list obsahuje nepovolený obsah.</p>
              )}
            </div>
          </article>
          <div className="mt-3 grid gap-2">
            <TextField
              size="small"
              fullWidth
              label="Skúška na adresu"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              sx={fieldSx}
            />
            <Button
              variant="outlined"
              disabled={busy || !testTo.trim()}
              onClick={() => void sendTest()}
              sx={{ borderRadius: 0 }}
            >
              Poslať skúšku
            </Button>
          </div>
        </aside>
      </div>
    </ToolCard>
  );
}
