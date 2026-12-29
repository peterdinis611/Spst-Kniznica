"use client";

import { ViewTransition } from "react";
import Link from "next/link";
import { FlatCover } from "@/components/landing/FlatCover";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CatalogBook } from "@/lib/catalog";

type BookCardProps = {
  book: CatalogBook;
};

export function BookCard({ book }: BookCardProps) {
  const ratio = book.totalCopies
    ? book.availableCopies / book.totalCopies
    : 0;
  const stockLabel =
    book.availableCopies === 0
      ? "Nedostupné"
      : ratio <= 0.35
        ? "Málo kusov"
        : "Dostupné";
  const stockClass =
    book.availableCopies === 0
      ? "border-rule bg-paper text-muted-foreground"
      : ratio <= 0.35
        ? "border-stair-1 bg-[color-mix(in_srgb,var(--stair-1)_38%,var(--paper))] text-ink shadow-[0_1px_2px_rgba(14,26,36,0.16)]"
        : "border-transparent bg-accent text-accent-foreground";
  const stockHint =
    book.availableCopies === 0
      ? "Momentálne nie je voľný exemplár"
      : `${book.availableCopies} z ${book.totalCopies} exemplárov je voľných`;

  return (
    <article className="h-full">
      <Card
        size="sm"
        className="relative h-full gap-0 rounded-none bg-paper-deep/40 py-0 ring-rule transition duration-300 hover:-translate-y-1 hover:ring-ink/40 dark:bg-paper-deep/20 dark:ring-white/10 dark:hover:ring-white/25"
      >
        <Link
          href={`/books/${book.id}`}
          className="group flex h-full flex-col"
          aria-label={`${book.title}, ${book.author}. ${stockHint}.`}
        >
          <div className="overflow-hidden bg-black/5 px-3 py-4 sm:px-4 sm:py-5 dark:bg-white/5">
            <ViewTransition
              name={`book-cover-${book.id}`}
              share="morph"
              default="none"
            >
              <div
                className="mx-auto w-[82%] max-w-[10.5rem] transition duration-300 group-hover:scale-[1.02]"
                aria-hidden
              >
                <FlatCover
                  title={book.title}
                  author={book.author}
                  accent={book.accent}
                  secondary={book.secondary}
                  className="shadow-[6px_10px_0_rgba(0,0,0,0.18)] dark:shadow-[6px_10px_0_rgba(0,0,0,0.45)]"
                />
              </div>
            </ViewTransition>
          </div>

          <CardHeader className="gap-1 px-3 pt-3 pb-0 sm:gap-1.5 sm:px-4 lg:px-5">
            <CardTitle className="line-clamp-2 min-h-[2.5em] font-display text-[0.95rem] leading-snug break-words text-ink sm:text-lg lg:min-h-0 lg:text-xl">
              {book.title}
            </CardTitle>
            <CardDescription className="line-clamp-1 text-xs break-words sm:text-sm">
              {book.author}
            </CardDescription>
          </CardHeader>

          <CardFooter className="mt-auto min-w-0 justify-between gap-2 border-t-0 bg-transparent px-3 pt-2.5 pb-3.5 text-[10px] sm:px-4 sm:pt-3 sm:pb-5 sm:text-xs lg:px-5">
            <span className="min-w-0 truncate tracking-[0.1em] text-muted-foreground uppercase">
              {book.categoryName ?? "Katalóg"}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-ink">
              {book.availableCopies}/{book.totalCopies} ks
            </span>
          </CardFooter>
        </Link>

        <div className="absolute top-2 right-2 z-10 sm:top-3 sm:right-3" aria-hidden>
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="inline-flex rounded-full" />
              }
            >
              <Badge
                className={`h-auto rounded-full px-2 py-0.5 text-[9px] font-semibold tracking-wide sm:px-2.5 sm:py-1 sm:text-[10px] ${stockClass}`}
              >
                {stockLabel}
              </Badge>
            </TooltipTrigger>
            <TooltipContent side="left">{stockHint}</TooltipContent>
          </Tooltip>
        </div>
      </Card>
    </article>
  );
}
