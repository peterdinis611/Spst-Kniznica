"use client";

import { useDeferredValue, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useQueryStates } from "nuqs";
import { ArrowUpRight } from "@/components/icons";
import { ResultsStatus } from "@/components/a11y/ResultsStatus";
import { CatalogBreadcrumb } from "@/components/catalog/CatalogBreadcrumb";
import { CatalogChipRow } from "@/components/catalog/CatalogChipRow";
import { CatalogEmpty } from "@/components/catalog/CatalogEmpty";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { CatalogLoadMore } from "@/components/catalog/CatalogLoadMore";
import { CatalogTopBar } from "@/components/catalog/CatalogTopBar";
import { useCatalogLaneCount } from "@/hooks/use-catalog-lane-count";
import { useCatalogNearEndLoad } from "@/hooks/use-catalog-near-end-load";
import { useCursorCatalog } from "@/hooks/use-cursor-catalog";
import { useWindowScrollMargin } from "@/hooks/use-window-scroll-margin";
import {
  catalogItemA11y,
  catalogItemPositionLabel,
  shouldVirtualizeCatalog,
} from "@/lib/a11y/catalog-list";
import { categoriesCatalogParsers } from "@/lib/catalog/catalog-url";
import { searchCategoriesCursorAction } from "@/lib/catalog/actions";
import type { CatalogCategory } from "@/lib/catalog";
import {
  AccentFillDiv,
  VirtualList,
  VirtualRow,
} from "@/components/styled/primitives";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

type CategoriesCatalogProps = {
  initialCategories: CatalogCategory[];
};

export function CategoriesCatalog({
  initialCategories,
}: CategoriesCatalogProps) {
  const [urlState] = useQueryStates(categoriesCatalogParsers, {
    history: "push",
    scroll: false,
  });
  const urlQuery = urlState.q ?? "";
  const [liveQuery, setLiveQuery] = useState(urlQuery);
  const deferredQuery = useDeferredValue(liveQuery);

  useEffect(() => {
    setLiveQuery(urlQuery);
  }, [urlQuery]);

  const input = useMemo(
    () => ({
      search: deferredQuery.trim() || undefined,
      limit: 40,
    }),
    [deferredQuery],
  );

  const { items: results, isPending, hasMore, loadingMore, loadMore } =
    useCursorCatalog(searchCategoriesCursorAction, input, initialCategories);
  const resultsPending = isPending || deferredQuery !== liveQuery;
  const loadMoreIfNeeded = useEffectEvent(() => {
    void loadMore();
  });

  const chips = results.length > 0 ? results : initialCategories;
  const lanes = useCatalogLaneCount();
  const gridRef = useRef<HTMLUListElement>(null);
  const scrollMargin = useWindowScrollMargin(gridRef, [
    results.length,
    lanes,
    deferredQuery,
  ]);
  const virtualize = shouldVirtualizeCatalog(results.length);
  const virtualizer = useWindowVirtualizer({
    count: virtualize ? results.length : 0,
    estimateSize: () => 220,
    overscan: 8,
    lanes,
    scrollMargin,
  });
  const virtualItems = virtualizer.getVirtualItems();
  useEffect(() => {
    if (!virtualize) return;
    const last = virtualItems.at(-1);
    if (!last) return;
    if (last.index >= results.length - 4) {
      loadMoreIfNeeded();
    }
  }, [virtualize, virtualItems, results.length]);
  useCatalogNearEndLoad(!virtualize, hasMore, gridRef, loadMoreIfNeeded);

  return (
    <>
      <ResultsStatus
        count={results.length}
        labelSingular="kategória"
        labelPlural="kategórií"
        pending={resultsPending}
        query={liveQuery}
      />

      <CatalogBreadcrumb
        items={[{ label: "Katalóg", href: "/books" }, { label: "Kategórie" }]}
      />

      <CatalogTopBar
        title="Žánre a rady"
        lead="Tematické rady školského fondu. Otvor kategóriu a pozri tituly."
        searchAction="/categories"
        defaultQuery={urlQuery}
        placeholder="Názov kategórie…"
        showCategorySelect={false}
        onQueryChange={setLiveQuery}
      />

      <Separator className="mt-10 sm:mt-12" />

      <div
        className="space-y-6 pt-10 sm:pt-12"
        data-tour="categories-register"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              Evidencia
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tematické rady
              {liveQuery.trim() ? (
                <>
                  {" "}
                  · „<span className="text-ink">{liveQuery.trim()}</span>“
                </>
              ) : null}
              {resultsPending ? <span className="ml-2 text-xs">· hľadám…</span> : null}
            </p>
          </div>
          <Badge
            variant="secondary"
            className="h-auto rounded-none bg-paper-deep px-3 py-1 font-display text-sm tabular-nums text-ink ring-1 ring-rule dark:ring-white/10"
          >
            {results.length}{" "}
            <span className="font-sans font-normal text-muted-foreground">
              {results.length === 1 ? "kategória" : "kategórií"}
            </span>
          </Badge>
        </div>

        <CatalogChipRow label="Rýchly skok na kategóriu">
          {chips.map((item) => (
            <Link
              key={item.id}
              href={`/categories/${item.id}`}
              className="snap-start shrink-0 rounded-full border border-rule bg-paper-deep px-3.5 py-2 text-sm text-muted-foreground transition hover:border-ink/25 hover:bg-paper hover:text-ink dark:border-white/12"
            >
              {item.name}
            </Link>
          ))}
        </CatalogChipRow>
      </div>

      {results.length === 0 && resultsPending ? (
        <div className="mt-6">
          <CatalogSkeleton rows={5} />
        </div>
      ) : results.length === 0 ? (
        <CatalogEmpty
          title="Žiadna kategória"
          description="Skús iný výraz alebo vymaž vyhľadávanie."
          resetHref="/categories"
          resetLabel="Resetovať"
        />
      ) : virtualize ? (
        <VirtualList
          ref={gridRef}
          className={`relative mt-6 border-t border-rule pb-20 transition-opacity duration-200 dark:border-white/10 ${resultsPending ? "opacity-55" : "opacity-100"}`}
          $height={virtualizer.getTotalSize()}
          aria-busy={resultsPending || undefined}
          aria-label={`Zoznam kategórií, ${results.length} načítaných`}
        >
          {virtualItems.map((virtualItem) => {
            const category = results[virtualItem.index];
            if (!category) return null;
            const index = virtualItem.index;
            return (
              <VirtualRow
                key={category.id}
                id={category.id}
                data-index={index}
                ref={virtualizer.measureElement}
                className="absolute top-0 border-b border-rule dark:border-white/10"
                $start={virtualItem.start - scrollMargin}
                $widthPct={100 / lanes}
                $leftPct={(virtualItem.lane * 100) / lanes}
                {...catalogItemA11y(index, results.length)}
              >
                <CategoryCatalogLink
                  category={category}
                  index={index}
                  loadedCount={results.length}
                />
              </VirtualRow>
            );
          })}
        </VirtualList>
      ) : (
        <ul
          ref={gridRef}
          className={`mt-6 grid border-t border-rule pb-20 transition-opacity duration-200 dark:border-white/10 ${resultsPending ? "opacity-55" : "opacity-100"}`}
          style={{
            gridTemplateColumns: `repeat(${lanes}, minmax(0, 1fr))`,
          }}
          aria-busy={resultsPending || undefined}
          aria-label={`Zoznam kategórií, ${results.length} načítaných`}
        >
          {results.map((category, index) => (
            <li
              key={category.id}
              id={category.id}
              data-index={index}
              className="border-b border-rule dark:border-white/10"
              {...catalogItemA11y(index, results.length)}
            >
              <CategoryCatalogLink
                category={category}
                index={index}
                loadedCount={results.length}
              />
            </li>
          ))}
        </ul>
      )}

      <CatalogLoadMore
        hasMore={hasMore}
        loadingMore={loadingMore}
        loadedCount={results.length}
        onLoadMore={() => void loadMore()}
        itemLabel="kategórií"
        loadingLabel="Načítavam ďalšie kategórie…"
        ariaLabel="Načítať ďalšie kategórie"
      />
    </>
  );
}

function CategoryCatalogLink({
  category,
  index,
  loadedCount,
}: {
  category: CatalogCategory;
  index: number;
  loadedCount: number;
}) {
  const featured = index === 0;
  return (
    <Link
      href={`/categories/${category.id}`}
      className={cn(
        "group relative flex h-full flex-col gap-5 overflow-hidden px-3 py-8 transition sm:gap-6 sm:px-4 sm:py-10",
        featured && "sm:flex-row sm:items-end",
      )}
      aria-label={`${category.name}, ${catalogItemPositionLabel(index, loadedCount)}`}
    >
      <span
        className="pointer-events-none absolute top-6 right-3 font-display text-[clamp(3.5rem,12vw,6rem)] leading-none text-ink/[0.04] tabular-nums select-none dark:text-white/[0.05]"
        aria-hidden
      >
        {String(index + 1).padStart(2, "0")}
      </span>

      <AccentFillDiv
        $color={category.accent}
        className={cn(
          "relative shrink-0",
          featured ? "h-2 w-24 sm:h-24 sm:w-2" : "h-1.5 w-16",
        )}
        aria-hidden
      />

      <div className="relative min-w-0 flex-1">
        <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
          Rada {String(index + 1).padStart(2, "0")}
        </p>
        <h2
          className={cn(
            "mt-2 font-display leading-[0.98] tracking-tight text-ink transition group-hover:text-sage",
            featured
              ? "text-[clamp(2rem,5vw,3.25rem)]"
              : "text-[clamp(1.6rem,3.5vw,2.25rem)]",
          )}
        >
          {category.name}
        </h2>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
          {category.description}
        </p>

        <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-ink">
          Otvoriť kategóriu
          <ArrowUpRight
            className="size-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden
          />
        </span>
      </div>
    </Link>
  );
}
