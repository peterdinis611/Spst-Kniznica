import type { ReactNode } from "react";

type LegalPageProps = {
  eyebrow: string;
  title: string;
  lead: string;
  updated?: string;
  lang?: "sk" | "en";
  children: ReactNode;
};

export function LegalPage({
  eyebrow,
  title,
  lead,
  updated,
  lang = "sk",
  children,
}: LegalPageProps) {
  return (
    <article
      lang={lang}
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6 md:px-8 md:py-12"
    >
      <p className="font-mono text-[10px] tracking-[0.22em] text-sage uppercase">
        {eyebrow}
      </p>
      <h1 className="mt-3 max-w-3xl font-display text-[clamp(2.2rem,6vw,4rem)] leading-[0.95] tracking-tight text-ink">
        {title}
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
        {lead}
      </p>
      {updated ? (
        <p className="mt-3 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
          {lang === "en" ? "Updated" : "Aktualizované"} {updated}
        </p>
      ) : null}
      <div className="mt-10 space-y-10">{children}</div>
    </article>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="font-display text-2xl tracking-tight text-ink">{title}</h2>
      <div className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  );
}
