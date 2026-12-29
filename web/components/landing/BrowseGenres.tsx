"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@/components/icons";
import { FlatCover } from "@/components/landing/FlatCover";
import { Button } from "@/components/ui/button";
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

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function BrowseGenres({ categories, books }: BrowseGenresProps) {
  const [active, setActive] = useState(categories[0]?.id ?? "");
  const [items, setItems] = useState(() =>
    booksForCategory(books, categories[0]?.id ?? ""),
  );
  const [loading, setLoading] = useState(true);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({
    pointerId: -1,
    startX: 0,
    startScroll: 0,
    moved: false,
  });
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateEdges = useCallback(() => {
    const node = scrollerRef.current;
    if (!node) return;
    const max = node.scrollWidth - node.clientWidth;
    setCanPrev(node.scrollLeft > 2);
    setCanNext(max > 2 && node.scrollLeft < max - 2);
  }, []);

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

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;

    updateEdges();
    node.addEventListener("scroll", updateEdges, { passive: true });
    const resize = new ResizeObserver(updateEdges);
    resize.observe(node);

    const onWheel = (event: WheelEvent) => {
      if (node.scrollWidth <= node.clientWidth + 2) return;
      const delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      if (delta === 0) return;
      const max = node.scrollWidth - node.clientWidth;
      const next = Math.min(max, Math.max(0, node.scrollLeft + delta));
      if (next === node.scrollLeft) return;
      event.preventDefault();
      node.scrollLeft = next;
      updateEdges();
    };

    node.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      node.removeEventListener("scroll", updateEdges);
      node.removeEventListener("wheel", onWheel);
      resize.disconnect();
    };
  }, [categories.length, updateEdges]);

  useEffect(() => {
    if (!active) return;
    const tab = document.getElementById(`genre-tab-${active}`);
    tab?.scrollIntoView({
      inline: "nearest",
      block: "nearest",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
    updateEdges();
  }, [active, updateEdges]);

  const scrollByDir = (dir: -1 | 1) => {
    const node = scrollerRef.current;
    if (!node) return;
    node.scrollBy({
      left: dir * Math.min(280, Math.max(160, node.clientWidth * 0.7)),
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  if (categories.length === 0) {
    return null;
  }

  const panelId = "browse-genres-panel";
  const overflow = canPrev || canNext;

  return (
    <section
      data-tour="genres"
      className="relative z-10 px-5 py-16 sm:px-8 sm:py-20"
      aria-labelledby="browse-genres-heading"
    >
      <div className="mx-auto w-full min-w-0 max-w-6xl">
        <div className="flex items-end justify-between gap-4">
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
          {overflow ? (
            <div className="hidden shrink-0 gap-2 sm:flex">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="apple-press size-11 rounded-full border-rule bg-paper/80"
                disabled={!canPrev}
                onClick={() => scrollByDir(-1)}
                aria-label="Predošlé žánre"
              >
                <ArrowLeft className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="apple-press size-11 rounded-full border-rule bg-paper/80"
                disabled={!canNext}
                onClick={() => scrollByDir(1)}
                aria-label="Ďalšie žánre"
              >
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          ) : null}
        </div>

        <div className="relative mt-8">
          {canPrev ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-paper to-transparent"
            />
          ) : null}
          {canNext ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-paper to-transparent"
            />
          ) : null}

          <div
            ref={scrollerRef}
            className={cn(
              "flex snap-x snap-proximity gap-2 overflow-x-auto overscroll-x-contain pb-2",
              "cursor-grab touch-pan-x [scrollbar-width:thin] active:cursor-grabbing",
              "[&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-rule",
            )}
            role="tablist"
            aria-label="Žánre"
            onPointerDown={(event) => {
              if (event.pointerType === "touch") return;
              const node = scrollerRef.current;
              if (!node) return;
              dragRef.current = {
                pointerId: event.pointerId,
                startX: event.clientX,
                startScroll: node.scrollLeft,
                moved: false,
              };
            }}
            onPointerMove={(event) => {
              const drag = dragRef.current;
              const node = scrollerRef.current;
              if (!node || drag.pointerId !== event.pointerId) return;
              const dx = event.clientX - drag.startX;
              if (!drag.moved && Math.abs(dx) < 6) return;
              drag.moved = true;
              node.setPointerCapture(event.pointerId);
              node.scrollLeft = drag.startScroll - dx;
            }}
            onPointerUp={(event) => {
              const drag = dragRef.current;
              if (drag.pointerId !== event.pointerId) return;
              if (drag.moved) {
                event.preventDefault();
              }
              dragRef.current.pointerId = -1;
            }}
            onPointerCancel={() => {
              dragRef.current.pointerId = -1;
            }}
            onClickCapture={(event) => {
              if (!dragRef.current.moved) return;
              event.preventDefault();
              event.stopPropagation();
              dragRef.current.moved = false;
            }}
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
        </div>

        {overflow ? (
          <div className="mt-4 flex justify-center gap-2 sm:hidden">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="apple-press size-11 rounded-full border-rule bg-paper/80"
              disabled={!canPrev}
              onClick={() => scrollByDir(-1)}
              aria-label="Predošlé žánre"
            >
              <ArrowLeft className="size-4" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="apple-press size-11 rounded-full border-rule bg-paper/80"
              disabled={!canNext}
              onClick={() => scrollByDir(1)}
              aria-label="Ďalšie žánre"
            >
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </div>
        ) : null}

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
