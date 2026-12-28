"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FlatCover } from "@/components/landing/FlatCover";
import { searchBooksAction } from "@/lib/catalog/actions";
import type { CatalogBook, CatalogCategory } from "@/lib/catalog";
import { cn } from "@/lib/utils";

type BrowseGenresProps = {
  categories: CatalogCategory[];
  books: CatalogBook[];
};

function booksForCategory(books: CatalogBook[], categoryId: string) {
  return books.filter((book) => book.categoryId === categoryId).slice(0, 4);
}

export function BrowseGenres({ categories, books }: BrowseGenresProps) {
  const [active, setActive] = useState(categories[0]?.id ?? "");
  const [items, setItems] = useState(() =>
    booksForCategory(books, categories[0]?.id ?? ""),
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const local = booksForCategory(books, active);

    if (local.length >= 4) {
      setItems(local);
      setLoading(false);
      return;
    }

    setLoading(true);
    void searchBooksAction({
      categoryId: active,
      page: 1,
      pageSize: 4,
    })
      .then((result) => {
        if (cancelled) return;
        const fetched = result?.data?.items ?? local;
        setItems(fetched);
      })
      .catch(() => {
        if (!cancelled) setItems(local);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [active, books]);

  if (categories.length === 0) {
    return null;
  }

  const panelId = "browse-genres-panel";

  return (
    <section
      className="relative z-10 px-5 py-16 sm:px-8 sm:py-20"
      aria-labelledby="browse-genres-heading"
    >
      <div className="mx-auto w-full min-w-0 max-w-6xl">
        <div className="max-w-xl">
          <p className="text-[13px] font-semibold tracking-[0.16em] text-sage uppercase">
            Žánre
          </p>
          <h2
            id="browse-genres-heading"
            className="mt-2 font-display text-[clamp(1.8rem,4.5vw,3rem)] leading-[1.05] tracking-[-0.03em] text-ink"
          >
            Prehliadať podľa nálady
          </h2>
        </div>

        <div
          className="mt-8 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Žánre"
        >
          {categories.map((category) => {
            const selected = category.id === active;
            return (
              <div key={category.id} role="presentation" className="shrink-0">
                <button
                  type="button"
                  role="tab"
                  id={`genre-tab-${category.id}`}
                  aria-selected={selected}
                  aria-controls={panelId}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(category.id)}
                  className={cn(
                    "apple-press whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-medium transition",
                    selected
                      ? "bg-ink text-paper"
                      : "bg-paper-deep text-muted-foreground hover:text-ink",
                  )}
                >
                  {category.name}
                </button>
              </div>
            );
          })}
          <div className="shrink-0">
            <Link
              href="/categories"
              className="apple-press inline-flex rounded-full px-4 py-2.5 text-sm font-medium text-accent"
            >
              Všetky
            </Link>
          </div>
        </div>

        <ul
          id={panelId}
          role="tabpanel"
          aria-labelledby={active ? `genre-tab-${active}` : undefined}
          aria-busy={loading}
          className="mt-10 grid min-w-0 grid-cols-2 gap-5 sm:gap-8 lg:grid-cols-4"
        >
          {items.map((book) => (
            <li key={book.id} className="min-w-0">
              <Link
                href={`/books/${book.id}`}
                className="apple-press group block"
                aria-label={`${book.title}, ${book.author}. ${book.availableCopies} z ${book.totalCopies} exemplárov.`}
              >
                <div
                  className="rounded-[1.35rem] bg-paper-deep/80 p-4"
                  aria-hidden
                >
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
                <p className="mt-3 line-clamp-2 font-display text-[1.05rem] leading-snug tracking-[-0.02em] text-ink sm:text-lg">
                  {book.title}
                </p>
                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {book.author}
                </p>
                <p className="mt-1.5 text-sm font-medium text-ink">
                  {book.availableCopies}/{book.totalCopies} ks
                </p>
              </Link>
            </li>
          ))}
        </ul>

        {items.length === 0 && !loading ? (
          <p className="mt-8 text-[15px] text-muted-foreground">
            V tejto rade momentálne nemáme tituly.{" "}
            <Link
              href={active ? `/categories/${active}` : "/categories"}
              className="apple-press font-medium text-accent"
            >
              Otvoriť kategóriu
            </Link>
          </p>
        ) : null}
      </div>
    </section>
  );
}
