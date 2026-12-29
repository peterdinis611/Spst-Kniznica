import Link from "next/link";
import { ArrowUpRight } from "@/components/icons";

const steps: ReadonlyArray<{
  n: string;
  title: string;
  body: string;
}> = [
  {
    n: "01",
    title: "Nájdite titul",
    body: "Hľadajte podľa názvu alebo autora, prípadne prelistujte populárne knihy a žánre.",
  },
  {
    n: "02",
    title: "Otvorte detail",
    body: "Na stránke knihy uvidíte autora, kategóriu a koľko exemplárov je voľných.",
  },
  {
    n: "03",
    title: "Vystavte lístok",
    body: "Po prihlásení rezervujete titul. Výpožičný pult ho potom vydá, vráti alebo zruší.",
  },
];

export function HowToUse() {
  return (
    <section
      id="ako-pouzivat"
      data-tour="how-to"
      className="relative z-10 px-5 py-16 sm:px-8 sm:py-24"
      aria-labelledby="how-to-use-heading"
    >
      <div className="mx-auto w-full min-w-0 max-w-6xl">
        <div className="max-w-2xl">
          <p className="text-[13px] font-semibold tracking-[0.16em] text-sage uppercase">
            Ako to používať
          </p>
          <h2
            id="how-to-use-heading"
            className="mt-3 font-display text-[clamp(1.9rem,5vw,3.2rem)] leading-[1.05] tracking-[-0.03em] text-balance text-ink"
          >
            Tri kroky od otázky po výpožičku.
          </h2>
        </div>

        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <li
              key={step.n}
              className="rounded-[1.6rem] bg-paper-deep/70 px-6 py-7 shadow-[0_16px_40px_rgba(14,26,36,0.04)]"
            >
              <p className="font-display text-sm tracking-[0.16em] text-sage">
                {step.n}
              </p>
              <h3 className="mt-4 font-display text-[1.65rem] leading-tight tracking-[-0.025em] text-ink">
                {step.title}
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </li>
          ))}
        </ol>

        <Link
          href="/books"
          prefetch="navigation"
          className="apple-press mt-10 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[15px] font-semibold text-paper"
        >
          Otvoriť katalóg
          <ArrowUpRight className="size-4" strokeWidth={1.8} aria-hidden />
        </Link>
      </div>
    </section>
  );
}
