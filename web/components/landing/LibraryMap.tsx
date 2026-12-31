"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { siteConfig } from "@/lib/site";
import { hasMapsConsent, subscribeConsent } from "@/lib/privacy/consent";

type Geocode = {
  displayName: string;
  osmEmbedUrl: string;
  osmUrl: string;
};

type LibraryMapProps = {
  query?: string;
  className?: string;
};

export function LibraryMap({
  query = siteConfig.geocodeQuery,
  className,
}: LibraryMapProps) {
  const [data, setData] = useState<Geocode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const mapsAllowed = useSyncExternalStore(
    subscribeConsent,
    hasMapsConsent,
    () => false,
  );
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mapsAllowed) return;
    const node = rootRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [mapsAllowed]);

  useEffect(() => {
    if (!visible || !mapsAllowed) return;
    let cancelled = false;
    const params = new URLSearchParams({ q: query });
    (async () => {
      try {
        const res = await fetch(`/api/geocode?${params.toString()}`, {
          cache: "force-cache",
        });
        if (!res.ok) throw new Error("Geokódovanie zlyhalo");
        const json = (await res.json()) as Geocode;
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Mapa nedostupná");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mapsAllowed, query, visible]);

  if (!mapsAllowed) {
    return (
      <div ref={rootRef} className="space-y-2">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Mapa sa načíta až po súhlase. Adresa ostáva vyššie.
        </p>
        <button
          type="button"
          className="font-mono text-[11px] tracking-wide text-sage underline-offset-2 hover:underline"
          onClick={() => window.dispatchEvent(new Event("spst:consent-open"))}
        >
          Povoliť mapu
        </button>
      </div>
    );
  }

  if (error) {
    return (
      <p className="font-mono text-[11px] text-muted-foreground" role="status">
        {error}
      </p>
    );
  }

  if (!data) {
    return (
      <div ref={rootRef}>
        <p
          className="font-mono text-[11px] text-muted-foreground"
          role="status"
          aria-live="polite"
          aria-busy={visible}
        >
          {visible ? "Načítavam mapu…" : "Mapa sa načíta pri zobrazení."}
        </p>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={className ? `space-y-2 ${className}` : "space-y-2"}
    >
      <p className="text-xs leading-relaxed text-muted-foreground">
        {data.displayName}
      </p>
      <iframe
        title={`Mapa školy: ${siteConfig.addressShort}`}
        src={data.osmEmbedUrl}
        className="h-44 w-full border border-rule bg-paper-deep sm:h-52"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
      <Link
        href={data.osmUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex font-mono text-[11px] tracking-wide text-sage underline-offset-2 hover:underline"
      >
        Otvoriť v OpenStreetMap
        <span className="sr-only"> (nové okno)</span>
      </Link>
    </div>
  );
}
