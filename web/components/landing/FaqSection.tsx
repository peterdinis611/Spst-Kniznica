import Link from "next/link";
import { libraryFaqs } from "@/lib/content/faq";

const faqs = libraryFaqs;

export function FaqSection() {
  return (
    <section
      id="faq"
      data-tour="faq"
      className="relative z-10 px-5 py-16 sm:px-8 sm:py-24"
      aria-labelledby="faq-heading"
    >
      <div className="mx-auto grid w-full min-w-0 max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <p className="text-[13px] font-semibold tracking-[0.16em] text-sage uppercase">
            Otázky
          </p>
          <h2
            id="faq-heading"
            className="mt-3 font-display text-[clamp(1.9rem,5vw,3.2rem)] leading-[1.05] tracking-[-0.03em] text-balance text-ink"
          >
            Často sa pýtate
          </h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
            Katalóg, rezervácie a výpožičný pult SPŠT Bardejov — stručne a bez
            obchádzok.
          </p>
          <Link
            href="/books"
            className="apple-press mt-8 inline-flex text-[15px] font-medium text-accent"
          >
            Prejsť do katalógu
          </Link>
        </div>

        <div className="overflow-hidden rounded-[1.6rem] bg-paper-deep/70">
          {faqs.map((item) => (
            <details
              key={item.q}
              className="group border-b border-rule/70 last:border-b-0"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 text-left outline-none marker:content-none active:bg-paper/50 focus-visible:bg-paper/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sage [&::-webkit-details-marker]:hidden sm:px-6">
                <span className="font-display text-[1.15rem] leading-snug tracking-[-0.02em] text-ink sm:text-[1.3rem]">
                  {item.q}
                </span>
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-paper text-lg leading-none text-muted-foreground transition group-open:rotate-45 group-open:text-ink"
                  aria-hidden
                >
                  +
                </span>
              </summary>
              <p className="px-5 pb-5 text-[15px] leading-relaxed text-muted-foreground sm:px-6 sm:leading-7">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
