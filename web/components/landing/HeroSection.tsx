import Link from "next/link";
import { Search } from "@/components/icons";
import { HeroShelf } from "@/components/landing/HeroShelf";
import type { CarouselBook } from "@/lib/catalog";

type HeroSectionProps = {
  books: CarouselBook[];
};

export function HeroSection({ books }: HeroSectionProps) {
  return (
    <section
      className="relative z-10 mx-auto grid w-full min-w-0 max-w-6xl items-center gap-10 px-5 pt-8 pb-16 sm:px-8 sm:pt-12 sm:pb-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:pt-16 lg:pb-24"
      aria-labelledby="hero-heading"
    >
      <div className="min-w-0 max-w-xl">
        <p
          data-festive-kicker
          className="reveal text-[13px] font-semibold tracking-[0.18em] text-sage uppercase"
        >
          Školský katalóg · Bardejov
        </p>
        <h1
          id="hero-heading"
          className="reveal reveal-delay-1 mt-4 font-display text-[clamp(2.6rem,8vw,5.4rem)] leading-[0.96] font-medium tracking-[-0.035em] text-balance text-ink"
        >
          Akú knihu hľadáte?
        </h1>
        <p className="reveal reveal-delay-2 mt-5 max-w-md text-[17px] leading-relaxed tracking-[-0.01em] text-muted-foreground">
          Fond SPST na jednom mieste — autori, kategórie a voľné exempláre.
          Nájdite titul a vystavte lístok bez obchádzania regálov.
        </p>

        <search className="reveal reveal-delay-3 mt-8 block">
          <form
            action="/books"
            method="get"
            aria-label="Hľadať v katalógu"
            data-tour="hero-search"
            className="flex h-14 items-center gap-3 rounded-full border border-rule/80 bg-paper/80 px-5 shadow-[0_10px_40px_rgba(14,26,36,0.06)] backdrop-blur-xl transition-[border-color,box-shadow] duration-200 focus-within:border-sage focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--sage)_45%,transparent)]"
          >
            <button
              type="submit"
              className="apple-press -ml-1 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground"
              aria-label="Hľadať"
            >
              <Search className="size-4" strokeWidth={1.8} aria-hidden />
            </button>
            <input
              type="search"
              name="q"
              placeholder="Názov, autor alebo vydanie"
              aria-label="Hľadať názov, autora alebo vydanie"
              className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-muted-foreground focus-visible:outline-none"
            />
          </form>
        </search>

        <div className="reveal reveal-delay-4 mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link
            href="/books"
            prefetch="navigation"
            data-tour="hero-catalog"
            className="apple-press inline-flex h-12 items-center rounded-full bg-ink px-6 text-[15px] font-semibold tracking-[-0.01em] text-paper"
          >
            Preskúmať katalóg
          </Link>
          <Link
            href="/bookings"
            prefetch="navigation"
            className="apple-press text-[15px] font-medium text-accent"
          >
            Výpožičný pult
          </Link>
        </div>
      </div>

      <div className="reveal reveal-delay-2">
        <HeroShelf books={books} />
      </div>
    </section>
  );
}
