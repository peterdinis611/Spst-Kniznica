"use client";

import { useActionState, useState } from "react";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { ToolShell } from "@/components/admin/tools/ToolShell";
import { AdminFormSubmitButton } from "@/components/forms/form-status";
import type { CopyLabel } from "@/lib/admin/staff-ops";
import { fetchCopyLabels } from "@/lib/admin/staff-ops";

export function LabelsToolsPage() {
  const notify = useNotify();
  const [bookId, setBookId] = useState("");
  const [labels, setLabels] = useState<CopyLabel[]>([]);
  const [, loadAction] = useActionState(async (_prev: null, formData: FormData) => {
    const nextId = String(formData.get("bookId") ?? bookId).trim();
    try {
      setLabels(await fetchCopyLabels(nextId || undefined));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Štítky sa nepodarilo načítať", {
        type: "error",
      });
    }
    return null;
  }, null);

  return (
    <ToolShell
      title="Štítky exemplárov"
      eyebrow="BookService · inventárne číslo + čiarový kód"
      lead="Vytlač štítky pre jeden titul alebo celý fond. Prázdne ID knihy načíta všetky kópie (max. 2000)."
    >
      <form
        className="flex flex-col gap-2 sm:flex-row print:hidden"
        action={loadAction}
      >
        <TextField
          size="small"
          name="bookId"
          label="ID knihy (voliteľné)"
          value={bookId}
          onChange={(event) => setBookId(event.target.value)}
          sx={{ "& .MuiOutlinedInput-root": { borderRadius: 0 }, flex: 1 }}
        />
        <AdminFormSubmitButton
          variant="contained"
          color="secondary"
          idle="Pripraviť štítky"
          pendingLabel="Načítavam…"
          sx={{ borderRadius: 0 }}
        />
        <Button
          type="button"
          variant="outlined"
          disabled={labels.length === 0}
          sx={{ borderRadius: 0 }}
          onClick={() => window.print()}
        >
          Tlačiť
        </Button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {labels.map((label) => (
          <article
            key={label.copyId}
            className="break-inside-avoid border border-ink bg-paper p-4 dark:border-white/30"
          >
            <p className="font-mono text-[10px] tracking-[0.2em] text-sage uppercase">SPST Knižnica</p>
            <h2 className="mt-2 font-display text-xl leading-tight text-ink">{label.title}</h2>
            <p className="text-sm text-muted-foreground">{label.author}</p>
            <p className="mt-3 font-mono text-sm tracking-wide text-ink">{label.inventoryNumber}</p>
            <p className="font-mono text-xs text-muted-foreground">{label.barcode || "bez barcode"}</p>
            {label.shelfLocation ? (
              <p className="mt-2 text-xs text-muted-foreground">Regál {label.shelfLocation}</p>
            ) : null}
          </article>
        ))}
      </div>
    </ToolShell>
  );
}
