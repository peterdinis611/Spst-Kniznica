import type { Metadata } from "next";
import Link from "next/link";
import {
  AUTOMATION_WARNING,
  usageAllowed,
  usageEnforcement,
  usageForbidden,
} from "@/lib/content/usage-rules";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Pravidlá používania",
  description:
    "Pravidlá SPST Knižnice: verejný katalóg áno, boty, scraping a hromadná automatizácia nie.",
  path: "/usage-rules",
  keywords: ["pravidlá knižnice", "zákaz scrapingu", "boty"],
});

export default function UsageRulesPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6 md:px-8 md:py-12">
      <p className="font-mono text-[10px] tracking-[0.22em] text-sage uppercase">
        SPST Knižnica · čitateľský poriadok
      </p>
      <h1 className="mt-3 max-w-3xl font-display text-[clamp(2.2rem,6vw,4rem)] leading-[0.95] tracking-tight text-ink">
        Pravidlá používania
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
        Katalóg je pre žiakov, učiteľov a knihovníka. Bežné čítanie webu je v
        poriadku. Strojové vyťažovanie fondu nie.
      </p>

      <aside
        className="mt-8 border border-ink bg-ink px-5 py-5 text-paper sm:px-7 sm:py-6"
        aria-labelledby="automation-warning-heading"
      >
        <p
          id="automation-warning-heading"
          className="font-mono text-[10px] tracking-[0.2em] text-mint uppercase"
        >
          Automatizácia
        </p>
        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed sm:text-base">
          {AUTOMATION_WARNING}
        </p>
      </aside>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
        <section aria-labelledby="forbidden-heading">
          <h2
            id="forbidden-heading"
            className="font-display text-3xl tracking-tight text-ink"
          >
            Čo je zakázané
          </h2>
          <ol className="mt-6 divide-y divide-rule border-y border-rule">
            {usageForbidden.map((item, index) => (
              <li key={item.title} className="grid gap-3 py-5 sm:grid-cols-[3.5rem_1fr]">
                <span className="font-mono text-sm text-sage">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-display text-xl tracking-tight text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="space-y-8">
          <section
            className="border border-rule bg-paper-deep/60 px-5 py-6"
            aria-labelledby="allowed-heading"
          >
            <h2
              id="allowed-heading"
              className="font-display text-2xl tracking-tight text-ink"
            >
              Čo je v poriadku
            </h2>
            <ul className="mt-5 space-y-4">
              {usageAllowed.map((item) => (
                <li key={item.title}>
                  <p className="text-sm font-semibold text-ink">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {item.detail}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="enforcement-heading">
            <h2
              id="enforcement-heading"
              className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase"
            >
              Čo sa stane pri porušení
            </h2>
            <ul className="mt-4 space-y-3">
              {usageEnforcement.map((item) => (
                <li
                  key={item}
                  className="border-l-2 border-sage pl-3 text-sm leading-relaxed text-ink"
                >
                  {item}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <p className="mt-12 text-sm text-muted-foreground">
        Výnimku pre školský výskum alebo knižničnú prácu treba dohodnúť s
        knihovníkom. Na bežnú pomoc použi{" "}
        <Link
          href="/report-issue"
          className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
        >
          Nahlásiť chybu
        </Link>
        .
      </p>
    </div>
  );
}
