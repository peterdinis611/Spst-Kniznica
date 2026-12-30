"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen } from "@/components/icons";
import { FlatCover } from "@/components/landing/FlatCover";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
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
  const activeCategory = categories.find((category) => category.id === active);
  const showEmpty = items.length === 0 && !loading;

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
              "[&::-webkit-scrollbar]:h-1.5",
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

        {showEmpty ? (
          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={active ? `genre-tab-${active}` : undefined}
            className="relative mt-10 overflow-hidden rounded-[1.6rem] border border-dashed border-rule bg-paper-deep/40 dark:border-white/12"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-8 bottom-0 flex h-16 items-end justify-center gap-1.5 opacity-40"
            >
              <span className="h-10 w-2.5 rounded-t-sm bg-ink/15" />
              <span className="h-14 w-3 rounded-t-sm bg-sage/35" />
              <span className="h-8 w-2 rounded-t-sm bg-ink/10" />
              <span className="h-12 w-2.5 rounded-t-sm bg-ink/20" />
              <span className="h-9 w-2 rounded-t-sm bg-accent/25" />
            </div>
            <Empty
              role="status"
              aria-live="polite"
              className="relative z-10 min-h-56 border-0 py-14 sm:min-h-64"
            >
              <EmptyHeader>
                <EmptyMedia
                  variant="icon"
                  className="size-12 rounded-2xl bg-paper text-ink shadow-[0_10px_24px_rgba(14,26,36,0.08)] ring-1 ring-rule dark:ring-white/10"
                >
                  <BookOpen className="size-5" strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyTitle className="font-display text-[1.65rem] leading-tight tracking-[-0.03em] text-ink sm:text-3xl">
                  Polica je zatiaľ prázdna
                </EmptyTitle>
                <EmptyDescription className="max-w-md text-[15px] text-muted-foreground">
                  {activeCategory
                    ? `V rade ${activeCategory.name} momentálne nemáme tituly.`
                    : "V tejto rade momentálne nemáme tituly."}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  className="apple-press rounded-full bg-accent px-5 text-accent-foreground hover:bg-accent-deep"
                  nativeButton={false}
                  render={
                    <Link
                      href={active ? `/categories/${active}` : "/categories"}
                    />
                  }
                >
                  Otvoriť kategóriu
                </Button>
              </EmptyContent>
            </Empty>
          </div>
        ) : (
          <ul
            id={panelId}
            role="tabpanel"
            aria-labelledby={active ? `genre-tab-${active}` : undefined}
            aria-busy={loading}
            className="mt-10 grid min-w-0 grid-cols-2 gap-5 sm:gap-8 lg:grid-cols-4"
          >
            {loading && items.length === 0
              ? ["cover", "spine", "folio", "jacket"].map((slot) => (
                  <li key={`genre-skel-${slot}`} className="min-w-0">
                    <Skeleton className="aspect-[3/4] rounded-[1.35rem] bg-paper-deep" />
                    <Skeleton className="mt-3 h-5 w-4/5 bg-paper-deep" />
                    <Skeleton className="mt-2 h-4 w-2/5 bg-paper-deep" />
                  </li>
                ))
              : items.map((book) => (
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
        )}
      </div>
    </section>
  );
}
