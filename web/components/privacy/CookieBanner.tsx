"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { MAIN_CONTENT_ID } from "@/lib/a11y/ids";
import { COOKIES_PATH, PRIVACY_PATH } from "@/lib/content/legal-paths";
import type { ConsentState } from "@/lib/privacy/consent";
import { readConsent, writeConsent } from "@/lib/privacy/consent";

export function CookieBanner() {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [maps, setMaps] = useState(false);

  useEffect(() => {
    const current = readConsent();
    setReady(true);
    if (!current) {
      setOpen(true);
      return;
    }
    setAnalytics(current.analytics);
    setMaps(current.maps);
  }, []);

  useEffect(() => {
    const reopen = () => {
      const current = readConsent();
      setAnalytics(current?.analytics ?? false);
      setMaps(current?.maps ?? false);
      setCustomize(true);
      setOpen(true);
    };
    window.addEventListener("spst:consent-open", reopen);
    return () => window.removeEventListener("spst:consent-open", reopen);
  }, []);

  useEffect(() => {
    if (!ready || !open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialogRef.current?.focus();
  }, [ready, open]);

  if (!ready || !open) return null;

  const restoreFocus = () => {
    const previous = previousFocusRef.current;
    requestAnimationFrame(() => {
      if (
        previous &&
        previous !== document.body &&
        document.contains(previous)
      ) {
        previous.focus();
        return;
      }
      document.getElementById(MAIN_CONTENT_ID)?.focus();
    });
  };

  const save = (next: Pick<ConsentState, "analytics" | "maps">) => {
    writeConsent(next);
    setOpen(false);
    setCustomize(false);
    restoreFocus();
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-x-0 bottom-0 z-[80] border-t border-ink bg-paper px-4 py-4 shadow-[0_-18px_40px_-28px_rgba(14,26,36,0.55)] outline-none sm:px-6"
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        <div>
          <p
            id={titleId}
            className="font-display text-xl tracking-tight text-ink"
          >
            Cookies a súkromie
          </p>
          <p
            id={descriptionId}
            className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground"
          >
            Nevyhnutné cookies držia prihlásenie. Analytiku a mapu OpenStreetMap
            zapneme len s tvojím súhlasom. Katalóg ostane dostupný aj bez nich.{" "}
            <Link
              href={COOKIES_PATH}
              className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
            >
              Cookies
            </Link>
            {" · "}
            <Link
              href={PRIVACY_PATH}
              className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
            >
              Ochrana údajov
            </Link>
          </p>
        </div>

        {customize ? (
          <fieldset className="space-y-3 border border-rule px-4 py-3">
            <legend className="px-1 font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
              Voliteľné
            </legend>
            <label className="flex items-start gap-3 text-sm text-ink">
              <input
                type="checkbox"
                className="mt-1"
                checked={analytics}
                onChange={(event) => setAnalytics(event.target.checked)}
              />
              <span>Analytika návštevnosti bez ukladania IP adresy</span>
            </label>
            <label className="flex items-start gap-3 text-sm text-ink">
              <input
                type="checkbox"
                className="mt-1"
                checked={maps}
                onChange={(event) => setMaps(event.target.checked)}
              />
              <span>Vložená mapa OpenStreetMap</span>
            </label>
          </fieldset>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="border border-ink bg-ink px-4 py-2 text-sm font-semibold text-paper"
            onClick={() => save({ analytics: true, maps: true })}
          >
            Prijať voliteľné
          </button>
          <button
            type="button"
            className="border border-ink bg-paper px-4 py-2 text-sm font-semibold text-ink"
            onClick={() => save({ analytics: false, maps: false })}
          >
            Odmietnuť voliteľné
          </button>
          {customize ? (
            <button
              type="button"
              className="border border-rule px-4 py-2 text-sm font-semibold text-ink"
              onClick={() => save({ analytics, maps })}
            >
              Uložiť výber
            </button>
          ) : (
            <button
              type="button"
              className="border border-rule px-4 py-2 text-sm font-semibold text-ink"
              onClick={() => setCustomize(true)}
            >
              Nastaviť
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
