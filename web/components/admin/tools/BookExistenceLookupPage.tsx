"use client";

import { useActionState, useState } from "react";
import { Link as RaLink } from "react-router-dom";
import { useNotify } from "react-admin";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { AdminFormSubmitButton } from "@/components/forms/form-status";
import { ToolCard, ToolShell } from "@/components/admin/tools/ToolShell";
import { adminHttp } from "@/lib/admin/http";
import type { BookExistenceLookupResult } from "@/lib/admin/book-existence";
import {
  existenceVerdict,
  lookupExistPath,
} from "@/lib/admin/book-existence";
import { CoverImage } from "@/components/catalog/CoverImage";
import { isAllowedCoverUrl } from "@/lib/catalog/covers";
import { isSafeHttpUrl } from "@/lib/security/safe-url";
import { cn } from "@/lib/utils";

const fieldSx = { "& .MuiOutlinedInput-root": { borderRadius: 0 } };

const TONE_CLASS: Record<
  ReturnType<typeof existenceVerdict>["tone"],
  string
> = {
  found: "border-sage bg-mint/30",
  online: "border-ink bg-paper-deep",
  missing: "border-stair-2/50 bg-stair-2/10",
  partial: "border-rule bg-card/70",
};

export function BookExistenceLookupPage() {
  const notify = useNotify();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<BookExistenceLookupResult | null>(null);
  const [, lookupAction, busy] = useActionState(
    async (_prev: null, formData: FormData) => {
      const trimmed = String(formData.get("query") ?? query).trim();
      if (trimmed.length < 2) {
        notify("Zadaj aspoň 2 znaky — ISBN, názov alebo autora", {
          type: "warning",
        });
        return null;
      }
      setResult(null);
      try {
        const data = await adminHttp<BookExistenceLookupResult>(
          lookupExistPath(trimmed),
        );
        setResult(data);
      } catch (err) {
        notify(err instanceof Error ? err.message : "Dohľadanie zlyhalo", {
          type: "error",
        });
      }
      return null;
    },
    null,
  );

  const verdict = result ? existenceVerdict(result) : null;

  return (
    <ToolShell
      title="Dohľadať knihu"
      eyebrow="Fond · Open Library · online katalógy"
      lead="Over, či titul existuje v školskej knižnici a či sa dá dohľadať online. Hodí sa pri nákupe, dare alebo otázke čitateľa."
    >
      <ToolCard title="Dopyt">
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-start"
          action={lookupAction}
        >
          <TextField
            size="small"
            fullWidth
            name="query"
            label="ISBN, názov alebo autor"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            sx={fieldSx}
            autoFocus
          />
          <AdminFormSubmitButton
            variant="contained"
            color="secondary"
            idle="Dohľadať"
            pendingLabel="Hľadám…"
            sx={{ borderRadius: 0, minWidth: 140, height: 40 }}
          />
        </form>
      </ToolCard>

      {busy ? <AdminSkeleton variant="panel" rows={5} label="Dohľadávam…" /> : null}

      {result && verdict ? (
        <>
          <section
            className={cn(
              "border px-4 py-4 dark:border-white/10",
              TONE_CLASS[verdict.tone],
            )}
          >
            <p className="font-mono text-[10px] tracking-[0.2em] text-sage uppercase">
              Výsledok · {result.query}
            </p>
            <h2 className="mt-2 font-display text-[1.7rem] leading-none tracking-tight text-ink">
              {verdict.title}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {verdict.detail}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Stamp
                label="Fond"
                value={result.catalogExists ? "Áno" : "Nie"}
                hint={
                  result.catalogExists
                    ? `${result.catalogTotal} záznamov`
                    : "V katalógu nie je"
                }
              />
              <Stamp
                label="Online"
                value={
                  result.onlineUnavailable
                    ? "?"
                    : result.onlineExists
                      ? "Áno"
                      : "Nie"
                }
                hint={
                  result.onlineUnavailable
                    ? "Zdroje neodpovedali"
                    : result.onlineExists
                      ? `${result.onlineMatches.length} záznamov`
                      : "Open Library nenašla"
                }
              />
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <ToolCard title="Školský fond">
              {result.catalogMatches.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Žiadna zhoda v katalógu.
                </p>
              ) : (
                <ul className="divide-y divide-rule dark:divide-white/10">
                  {result.catalogMatches.map((book) => (
                    <li key={book.id} className="py-3 first:pt-0 last:pb-0">
                      <RaLink
                        to={`/books/${book.id}/show`}
                        className="font-display text-lg leading-tight text-ink hover:text-sage"
                      >
                        {book.title}
                      </RaLink>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {book.author}
                        {book.isbn ? ` · ${book.isbn}` : ""}
                        {book.publishedYear ? ` · ${book.publishedYear}` : ""}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {book.availableCopies}/{book.totalCopies} dostupných
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {!result.catalogExists ? (
                <Button
                  component={RaLink}
                  to="/books/create"
                  variant="outlined"
                  size="small"
                  sx={{ mt: 2, borderRadius: 0 }}
                >
                  Pridať do katalógu
                </Button>
              ) : null}
            </ToolCard>

            <ToolCard title="Online záznamy">
              {result.onlineMatches.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {result.onlineUnavailable
                    ? "Online vyhľadávanie teraz zlyhalo."
                    : "Open Library tento dopyt nenašla."}
                </p>
              ) : (
                <ul className="divide-y divide-rule dark:divide-white/10">
                  {result.onlineMatches.map((hit, index) => (
                    <li
                      key={`${hit.sourceUrl ?? hit.isbn ?? hit.title}-${index}`}
                      className="flex gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      {hit.coverUrl && isAllowedCoverUrl(hit.coverUrl) ? (
                        <CoverImage
                          src={hit.coverUrl}
                          alt=""
                          title={hit.title ?? undefined}
                          compact
                          className="h-16 w-11 shrink-0 border border-rule"
                          fallback={
                            <span className="h-16 w-11 shrink-0 border border-rule bg-paper-deep" />
                          }
                        />
                      ) : (
                        <span className="h-16 w-11 shrink-0 border border-rule bg-paper-deep" />
                      )}
                      <div className="min-w-0">
                        <p className="font-display text-lg leading-tight text-ink">
                          {hit.title ?? "Bez názvu"}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {[hit.authors, hit.isbn, hit.publishedYear]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {hit.sourceUrl && isSafeHttpUrl(hit.sourceUrl) ? (
                          <a
                            href={hit.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-block text-sm text-sage underline-offset-2 hover:underline"
                          >
                            Otvoriť záznam
                          </a>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </ToolCard>
          </div>

          <ToolCard title="Dohľadať ručne online">
            <p className="mb-3 text-sm text-muted-foreground">
              Otvorí vyhľadávanie v bibliografických katalógoch v novej karte.
            </p>
            <div className="flex flex-wrap gap-2">
              {result.onlineLinks
                .filter((link) => isSafeHttpUrl(link.url))
                .map((link) => (
                  <Button
                    key={link.label}
                    component="a"
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    variant="outlined"
                    size="small"
                    sx={{ borderRadius: 0 }}
                  >
                    {link.label}
                  </Button>
                ))}
            </div>
          </ToolCard>
        </>
      ) : null}
    </ToolShell>
  );
}

function Stamp({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="border border-rule bg-paper/80 px-4 py-3 dark:border-white/10">
      <p className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 font-display text-3xl leading-none tracking-tight">
        {value}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
