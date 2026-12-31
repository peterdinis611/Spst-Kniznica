"use client";

import { useActionState, useEffect, useEffectEvent, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight } from "@/components/icons";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  isTurnstileConfigured,
  TurnstileWidget,
} from "@/components/security/TurnstileWidget";
import { RuleDotGrid } from "@/components/styled/primitives";
import type { SupportTicketKind } from "@/lib/ops/support-ticket";
import {
  isSupportTicketCode,
  safeRelativePath,
  SUPPORT_TICKET_KINDS,
} from "@/lib/ops/support-ticket";
import { cn } from "@/lib/utils";

const KIND_COPY: Record<
  SupportTicketKind,
  { label: string; note: string }
> = {
  bug: { label: "Chyba v aplikácii", note: "Stránka padá, tlačidlo nereaguje" },
  catalog: { label: "Katalóg / kniha", note: "Zlý údaj, chýbajúci titul" },
  account: { label: "Účet / prihlásenie", note: "Entra, výpožičky, kalendár" },
  other: { label: "Iné", note: "Niečo, čo sem nesedí" },
};

const fieldClass =
  "w-full border border-rule bg-paper px-3 py-2.5 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground focus:border-accent focus-visible:border-sage focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--sage)_40%,transparent)] disabled:cursor-not-allowed disabled:opacity-55 dark:bg-paper-deep";

type TicketFormState = {
  error: string | null;
  code: string | null;
  kind: SupportTicketKind | null;
  pagePath: string | null;
};

function TicketSubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="split-cta group w-full border border-ink bg-paper text-ink transition hover:-translate-y-0.5 disabled:opacity-60 sm:w-auto"
    >
      <span className="flex items-center px-6 py-3.5 text-sm font-semibold tracking-wide">
        {pending ? "Odosielam…" : "Odoslať tiket"}
      </span>
      <span className="flex items-center justify-center bg-ink px-4 text-paper transition group-hover:bg-accent group-hover:text-accent-foreground">
        <ArrowRight className="size-4" strokeWidth={2.2} aria-hidden />
      </span>
    </button>
  );
}

export function SupportTicketForm() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const from = safeRelativePath(searchParams.get("from") ?? "") ?? "";
  const turnstileRequired = isTurnstileConfigured();

  const [kind, setKind] = useState<SupportTicketKind>("bug");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [pagePath, setPagePath] = useState(from);
  const [reporterName, setReporterName] = useState("");
  const [reporterEmail, setReporterEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  const fillReporter = useEffectEvent(() => {
    if (user?.name && !reporterName) setReporterName(user.name);
    if (user?.email && !reporterEmail) setReporterEmail(user.email);
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: fill empty reporter fields when the signed-in profile arrives
  useEffect(() => {
    fillReporter();
  }, [user]);

  useEffect(() => {
    if (from && !pagePath) setPagePath(from);
  }, [from, pagePath]);

  const canSubmit = !(turnstileRequired && !turnstileToken);

  const [state, submitTicket] = useActionState(
    async (_prev: TicketFormState, formData: FormData): Promise<TicketFormState> => {
      try {
        const nextPath = safeRelativePath(String(formData.get("pagePath") ?? pagePath)) ?? "";
        const nextKind = String(formData.get("kind") ?? kind);
        const response = await fetch("/api/ops/support-tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: nextKind,
            subject: String(formData.get("subject") ?? subject),
            message: String(formData.get("message") ?? message),
            pagePath: nextPath,
            reporterName: String(formData.get("reporterName") ?? reporterName),
            reporterEmail: String(formData.get("reporterEmail") ?? reporterEmail),
            source: nextPath.startsWith("/admin") ? "admin" : "web",
            website: String(formData.get("website") ?? website),
            turnstileToken,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          code?: string;
          detail?: string;
        };
        if (!response.ok) {
          return {
            error: data.detail || "Hlásenie sa nepodarilo odoslať.",
            code: null,
            kind: null,
            pagePath: null,
          };
        }
        return {
          error: null,
          code: isSupportTicketCode(data.code) ? data.code : "T-OK",
          kind: SUPPORT_TICKET_KINDS.includes(nextKind as SupportTicketKind)
            ? (nextKind as SupportTicketKind)
            : kind,
          pagePath: nextPath || null,
        };
      } catch {
        return {
          error: "Sieť neodpovedá. Skús to znova o chvíľu.",
          code: null,
          kind: null,
          pagePath: null,
        };
      }
    },
    { error: null, code: null, kind: null, pagePath: null },
  );

  if (state.code) {
    return (
      <section className="relative overflow-hidden border border-rule bg-card px-5 py-10 sm:px-8">
        <p className="font-mono text-[11px] tracking-[0.22em] text-sage uppercase">
          Tiket prijatý
        </p>
        <h2 className="mt-3 font-display text-[clamp(2rem,5vw,3rem)] leading-none tracking-tight text-ink">
          Ďakujeme.
        </h2>
        <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">
          Číslo hlásenia je{" "}
          <span className="font-mono text-ink">{state.code}</span>. Tiket sme
          uložili a adminovi sme poslali e-mail; ak treba, ozveme sa na uvedenú
          adresu.
        </p>
        <dl className="mt-6 grid max-w-lg gap-3 border-t border-rule pt-5 text-sm sm:grid-cols-2">
          {state.kind ? (
            <div>
              <dt className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                Typ
              </dt>
              <dd className="mt-1 text-ink">{KIND_COPY[state.kind].label}</dd>
            </div>
          ) : null}
          {state.pagePath ? (
            <div>
              <dt className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                Stránka
              </dt>
              <dd className="mt-1 font-mono text-xs text-ink">{state.pagePath}</dd>
            </div>
          ) : null}
          <div>
            <dt className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
              Stav
            </dt>
            <dd className="mt-1 text-ink">Otvorený · čaká na personál</dd>
          </div>
        </dl>
        <Link
          href="/books"
          className="mt-8 inline-flex items-center gap-2 bg-ink px-5 py-3 text-sm font-semibold text-paper transition hover:bg-accent hover:text-accent-foreground"
        >
          Späť do katalógu
          <ArrowRight className="size-4" strokeWidth={1.8} aria-hidden />
        </Link>
      </section>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
      <aside className="relative">
        <p className="font-mono text-[11px] tracking-[0.22em] text-sage uppercase">
          Pomoc · tiket
        </p>
        <h1 className="mt-3 font-display text-[clamp(2.4rem,7vw,4.2rem)] leading-[0.92] tracking-tight text-ink">
          Nahlásiť
          <span className="block text-accent">chybu.</span>
        </h1>
        <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-foreground">
          Ak sa katalóg, výpožička alebo prihlásenie správa zvláštne, alebo web
          nie je prístupný, napíš čo sa stalo. Tiket uložíme a adminovi pošleme
          e-mail.
        </p>
        <ol className="mt-8 space-y-3 border-t border-rule pt-6 text-sm">
          <li className="flex gap-3">
            <span className="font-mono text-[11px] text-sage">01</span>
            <span>Popíš, čo si robil a čo sa pokazilo.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-[11px] text-sage">02</span>
            <span>Nechaj e-mail, aby sme vedeli odpovedať.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-[11px] text-sage">03</span>
            <span>Dostaneš číslo tiketu hneď po odoslaní.</span>
          </li>
        </ol>
      </aside>

      <form
        action={submitTicket}
        className="relative border border-rule bg-paper p-5 shadow-[0_28px_70px_-52px_rgba(14,26,36,0.45)] dark:bg-paper-deep sm:p-7"
      >
        <RuleDotGrid className="pointer-events-none absolute inset-0 opacity-[0.18] dark:opacity-[0.1]" />
        <div className="relative space-y-5">
          <fieldset>
            <legend className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
              Typ hlásenia
            </legend>
            <div className="mt-3 divide-y divide-rule border border-rule">
              {SUPPORT_TICKET_KINDS.map((value) => {
                const active = kind === value;
                return (
                  <label
                    key={value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 px-3 py-3 transition",
                      active
                        ? "bg-accent text-accent-foreground"
                        : "hover:bg-paper-deep",
                    )}
                  >
                    <input
                      type="radio"
                      name="kind"
                      value={value}
                      checked={active}
                      onChange={() => setKind(value)}
                      className="mt-1"
                    />
                    <span>
                      <span className="block text-sm font-semibold">
                        {KIND_COPY[value].label}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 block text-xs",
                          active
                            ? "text-accent-foreground/70"
                            : "text-muted-foreground",
                        )}
                      >
                        {KIND_COPY[value].note}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <label className="block">
            <span className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
              Predmet
            </span>
            <input
              className={cn(fieldClass, "mt-2")}
              name="subject"
              required
              maxLength={160}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Napr. katalóg nenačíta výsledky"
            />
          </label>

          <label className="block">
            <span className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
              Čo sa stalo
            </span>
            <textarea
              className={cn(fieldClass, "mt-2 min-h-32 resize-y")}
              name="message"
              required
              minLength={10}
              maxLength={2000}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Kedy, na ktorej stránke a čo si čakal namiesto chyby."
            />
          </label>

          <label className="block">
            <span className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
              Stránka
            </span>
            <input
              className={cn(fieldClass, "mt-2 font-mono text-xs")}
              name="pagePath"
              maxLength={240}
              value={pagePath}
              onChange={(event) => setPagePath(event.target.value)}
              placeholder="/books"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
                Meno
              </span>
              <input
                className={cn(fieldClass, "mt-2")}
                name="reporterName"
                required
                maxLength={120}
                autoComplete="name"
                value={reporterName}
                onChange={(event) => setReporterName(event.target.value)}
              />
            </label>
            <label className="block">
              <span className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
                E-mail
              </span>
              <input
                className={cn(fieldClass, "mt-2")}
                name="reporterEmail"
                type="email"
                required
                maxLength={320}
                autoComplete="email"
                value={reporterEmail}
                onChange={(event) => setReporterEmail(event.target.value)}
              />
            </label>
          </div>

          <div className="hidden" aria-hidden>
            <label>
              Web
              <input
                tabIndex={-1}
                name="website"
                autoComplete="off"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </label>
          </div>

          {turnstileRequired ? (
            <TurnstileWidget onToken={setTurnstileToken} />
          ) : null}

          {state.error ? (
            <p className="border border-stair-2/40 bg-stair-2/10 px-3 py-2 text-sm text-ink" role="alert">
              {state.error}
            </p>
          ) : null}

          <TicketSubmitButton disabled={!canSubmit} />
        </div>
      </form>
    </div>
  );
}
