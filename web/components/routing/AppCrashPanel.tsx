"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, RotateCcw } from "@/components/icons";
import { MainContent } from "@/components/a11y/MainContent";
import { reportClientError } from "@/lib/ops/report-client-error";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

type AppCrashPanelProps = {
  error?: Error & { digest?: string };
  title?: string;
  description?: string;
  homeHref?: string;
  homeLabel?: string;
  onRetry?: () => void;
  retryLabel?: string;
  reportSource?: "web" | "admin";
  className?: string;
};

export function AppCrashPanel({
  error,
  title = "Stránka sa zasekla",
  description = "Záznam sa nepodarilo vykresliť. Skús to znova; ak pád ostane, nahlás ho správcovi.",
  homeHref = "/",
  homeLabel = "Domov",
  onRetry,
  retryLabel = "Skúsiť znova",
  reportSource = "web",
  className,
}: AppCrashPanelProps) {
  const reduceMotion = useReducedMotion();
  const titleId = useId();
  const [showDetail, setShowDetail] = useState(false);
  const digest = error?.digest;
  const detail = error?.message?.trim();

  useEffect(() => {
    if (!error) return;
    console.error("[app-crash]", digest ?? error.name, error.message);
    const path =
      typeof window === "undefined" ? undefined : window.location.pathname;
    reportClientError({
      message: error.message || "Neočakávaná chyba stránky",
      path,
      digest,
      name: error.name,
      source: reportSource,
    });
  }, [digest, error, reportSource]);

  return (
    <MainContent
      className={cn(
        "relative isolate mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-12 sm:px-6 md:px-8 md:py-16",
        className,
      )}
    >
      <motion.article
        aria-labelledby={titleId}
        className="relative overflow-hidden border border-rule bg-card"
        initial={reduceMotion ? false : { opacity: 0, y: 18 }}
        animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EASE_OUT }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          aria-hidden
          style={{
            backgroundImage:
              "radial-gradient(var(--grain) 0.7px, transparent 0.7px)",
            backgroundSize: "7px 7px",
          }}
        />
        <p
          className="pointer-events-none absolute -right-4 top-6 font-display text-[clamp(7rem,24vw,13rem)] leading-none tracking-tighter text-ink/[0.05] select-none"
          aria-hidden
        >
          500
        </p>

        <div className="relative grid gap-0 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,0.62fr)]">
          <aside className="flex flex-col justify-between border-b border-rule bg-paper-deep px-6 py-8 lg:border-r lg:border-b-0 lg:px-8 lg:py-10">
            <div>
              <p className="font-mono text-[10px] font-semibold tracking-[0.28em] text-eyebrow uppercase">
                SPST · prevádzkový záznam
              </p>
              <p className="mt-6 font-display text-5xl leading-none tracking-tight text-ink md:text-6xl">
                Zlom
              </p>
              <p className="mt-3 max-w-[14rem] text-sm leading-relaxed text-muted-foreground">
                Katalógový lístok sa nepodarilo orazítkovať. Nič z tvojich dát sa
                tým nestratilo.
              </p>
            </div>
            <p className="mt-10 font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">
              {digest ? `odtlačok ${digest}` : "bez odtlačku"}
            </p>
          </aside>

          <div className="px-6 py-8 sm:px-8 md:px-10 md:py-10">
            <p className="font-mono text-[11px] font-semibold tracking-[0.24em] text-sage uppercase">
              Zachytený pád
            </p>
            <h1
              id={titleId}
              className="mt-3 font-display text-[clamp(2rem,5vw,3.1rem)] leading-[0.98] tracking-tight text-ink"
            >
              {title}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
              {description}
            </p>

            <div className="mt-8 h-px bg-rule" />

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center justify-center gap-2 border border-ink bg-ink px-5 py-3 text-sm font-semibold tracking-wide text-paper transition hover:-translate-y-0.5"
                >
                  <RotateCcw className="size-4" strokeWidth={2} aria-hidden />
                  {retryLabel}
                </button>
              ) : null}
              <Link
                href={homeHref}
                className="inline-flex items-center justify-center gap-2 border border-rule bg-paper px-5 py-3 text-sm font-semibold tracking-wide text-ink transition hover:-translate-y-0.5 hover:border-sage"
              >
                {homeLabel}
                <ArrowRight className="size-4" strokeWidth={2.2} aria-hidden />
              </Link>
              <Link
                href="/report-issue"
                className="inline-flex items-center justify-center px-1 py-3 text-sm font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
              >
                Nahlásiť chybu
              </Link>
            </div>

            {detail ? (
              <div className="mt-8">
                <button
                  type="button"
                  className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase hover:text-ink"
                  onClick={() => setShowDetail((open) => !open)}
                  aria-expanded={showDetail}
                >
                  {showDetail ? "Skryť technický detail" : "Technický detail"}
                </button>
                {showDetail ? (
                  <pre className="mt-3 overflow-x-auto border border-rule bg-paper px-3 py-3 font-mono text-xs leading-relaxed text-ink whitespace-pre-wrap">
                    {detail}
                  </pre>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </motion.article>
    </MainContent>
  );
}
