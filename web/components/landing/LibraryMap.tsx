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

const osmSearchUrl = `https://www.openstreetmap.org/search?query=${encodeURIComponent(siteConfig.address)}`;

function MapTextAlternative({ osmHref }: { osmHref: string }) {
  return (
    <div className="space-y-2">
      <p className="text-xs leading-relaxed text-ink">
        {siteConfig.name} sídli v budove školy na adrese{" "}
        {siteConfig.address.replace(/\.$/, "")}.
      </p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Telefón{" "}
        <Link
          href={`tel:${siteConfig.phone.replace(/\s/g, "")}`}
          className="text-ink hover:text-sage"
        >
          {siteConfig.phone}
        </Link>
        {" · "}
        e-mail{" "}
        <Link
          href={`mailto:${siteConfig.email}`}
          className="text-ink hover:text-sage"
        >
          {siteConfig.email}
        </Link>
        . Ďalšie údaje sú na stránke{" "}
        <Link href="/contact" className="text-ink hover:text-sage">
          Kontakt
        </Link>
        .
      </p>
      <Link
        href={osmHref}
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

  const wrapClass = className ? `space-y-3 ${className}` : "space-y-3";

  if (!mapsAllowed) {
    return (
      <div ref={rootRef} className={wrapClass}>
        <MapTextAlternative osmHref={osmSearchUrl} />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Vložená mapa tretej strany sa načíta až po súhlase. Adresa a cesta
          ostávajú v texte vyššie.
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
      <div ref={rootRef} className={wrapClass}>
        <MapTextAlternative osmHref={osmSearchUrl} />
        <p className="font-mono text-[11px] text-muted-foreground" role="status">
          {error}. Adresa a odkaz na mapu ostávajú vyššie.
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div ref={rootRef} className={wrapClass}>
        <MapTextAlternative osmHref={osmSearchUrl} />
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
    <div ref={rootRef} className={wrapClass}>
      <MapTextAlternative osmHref={data.osmUrl} />
      {data.displayName ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {data.displayName}
        </p>
      ) : null}
      <iframe
        title={`Mapa školy: ${siteConfig.address}`}
        src={data.osmEmbedUrl}
        className="h-44 w-full border border-rule bg-paper-deep sm:h-52"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
      <p className="text-xs leading-relaxed text-muted-foreground">
        Mapa je voliteľný vizuál tretej strany. Polohu a kontakt vieš použiť aj
        bez nej.
      </p>
    </div>
  );
}
