import Link from "next/link";
import { FlatCover } from "@/components/landing/FlatCover";
import { TrendingBooksControls } from "@/components/landing/TrendingBooksControls";
import type { CarouselBook } from "@/lib/catalog";

type TrendingBooksProps = {
  books: CarouselBook[];
};

export function TrendingBooks({ books }: TrendingBooksProps) {
  const items = books.slice(0, 8);

  if (items.length === 0) {
    return null;
  }

  return (
    <section
      data-tour="trending"
      className="relative z-10 px-5 py-16 sm:px-8 sm:py-20"
      aria-labelledby="trending-books-heading"
    >
      <div className="mx-auto w-full min-w-0 max-w-6xl">
        <TrendingBooksControls>
          <div className="min-w-0 flex-1 text-center">
            <p className="text-[13px] font-semibold tracking-[0.16em] text-sage uppercase">
              Fond
            </p>
            <h2
              id="trending-books-heading"
              className="mt-2 font-display text-[clamp(1.8rem,4.5vw,3rem)] leading-[1.05] tracking-[-0.03em] text-balance text-ink"
            >
              Populárne tituly
            </h2>
          </div>
        </TrendingBooksControls>

        <ul
          data-trending-scroller
          aria-label="Populárne knihy"
          className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [-ms-overflow-style:none] [scrollbar-width:none] sm:gap-6 [&::-webkit-scrollbar]:hidden"
        >
          {items.map((book) => (
            <li
              key={book.id}
              className="w-[min(68%,14.5rem)] shrink-0 snap-start sm:w-[38%] lg:w-[22%]"
            >
              <Link
                href={`/books/${book.id}`}
                prefetch={false}
                className="apple-press group flex h-full flex-col"
              >
                <div className="rounded-[1.35rem] bg-paper-deep/80 p-5 shadow-[0_18px_40px_rgba(14,26,36,0.06)]">
                  <div className="mx-auto w-[78%]">
                    <FlatCover
                      title={book.title}
                      author={book.author}
                      accent={book.accent}
                      secondary={book.secondary}
                      className="rounded-[0.95rem] shadow-[0_16px_32px_rgba(14,26,36,0.16)]"
                    />
                  </div>
                </div>
                <p className="mt-4 line-clamp-2 font-display text-[1.15rem] leading-snug tracking-[-0.02em] text-ink">
                  {book.title}
                </p>
                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {book.author}
                </p>
              </Link>
            </li>
          ))}
        </ul>

        <TrendingBooksControls placement="mobile" />
      </div>
    </section>
  );
}
