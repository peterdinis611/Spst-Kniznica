"use client";

import {
  Activity,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { X } from "@/components/icons";
import { ResultsStatus } from "@/components/a11y/ResultsStatus";
import { BookCard } from "@/components/catalog/BookCard";
import { BooksCatalogFacets } from "@/components/catalog/BooksCatalogFacets";
import { BooksCatalogFiltersDialog } from "@/components/catalog/BooksCatalogFiltersDialog";
import { CatalogBreadcrumb } from "@/components/catalog/CatalogBreadcrumb";
import { CatalogEmpty } from "@/components/catalog/CatalogEmpty";
import { CatalogLoadMore } from "@/components/catalog/CatalogLoadMore";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { CatalogTopBar } from "@/components/catalog/CatalogTopBar";
import { useBooksCatalogQuery } from "@/hooks/use-books-catalog-query";
import { useCatalogColumnCount } from "@/hooks/use-catalog-column-count";
import { useCatalogNearEndLoad } from "@/hooks/use-catalog-near-end-load";
import { useCursorCatalog } from "@/hooks/use-cursor-catalog";
import { useWindowScrollMargin } from "@/hooks/use-window-scroll-margin";
import {
  catalogItemA11y,
  catalogItemPositionLabel,
  shouldVirtualizeCatalog,
} from "@/lib/a11y/catalog-list";
import type { BooksCatalogFilters } from "@/lib/catalog/catalog-url";
import {
  languageFilterLabel,
} from "@/lib/catalog/catalog-url";
import { searchBooksCursorAction } from "@/lib/catalog/actions";
import type { CatalogAuthor, CatalogBook, CatalogCategory } from "@/lib/catalog";
import { VirtualList, VirtualRow } from "@/components/styled/primitives";
import { Separator } from "@/components/ui/separator";

type BooksCatalogProps = {
  initialBooks: CatalogBook[];
  initialCategories: CatalogCategory[];
  initialAuthors: CatalogAuthor[];
  shelfZones: Array<{ id: string; label: string }>;
};

/** Upper-bound row height so unmeasured virtual rows never overlap. */
function catalogRowEstimate(columns: number) {
  return columns === 2 ? 352 : 448;
}

/** Advanced filters that live in the dialog (category/author/available are inline). */
function countAdvancedFilters(filters: BooksCatalogFilters): number {
  let n = 0;
  if (filters.shelf) n += 1;
  if (filters.year != null) n += 1;
  if (filters.language) n += 1;
  return n;
}

export function BooksCatalog({
  initialBooks,
  initialCategories,
  initialAuthors,
  shelfZones,
}: BooksCatalogProps) {
  const { filters, setFilters } = useBooksCatalogQuery();
  const urlQuery = filters.q ?? "";
  const [liveQuery, setLiveQuery] = useState(urlQuery);
  const deferredQuery = useDeferredValue(liveQuery);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setLiveQuery(urlQuery);
  }, [urlQuery]);

  const activeFilters = useMemo(
    (): BooksCatalogFilters => ({
      ...filters,
      q: deferredQuery.trim() || undefined,
    }),
    [filters, deferredQuery],
  );

  const input = useMemo(
    () => ({
      search: activeFilters.q,
      categoryIds: activeFilters.categories,
      authorIds: activeFilters.authors,
      shelfLocation: activeFilters.shelf
        ? `${activeFilters.shelf}-`
        : undefined,
      availableOnly: activeFilters.available,
      language: activeFilters.language,
      year: activeFilters.year,
      limit: 40,
    }),
    [activeFilters],
  );

  const { items: results, isPending, hasMore, loadingMore, loadMore } =
    useCursorCatalog(searchBooksCursorAction, input, initialBooks);
  const resultsPending = isPending || deferredQuery !== liveQuery;
  const loadMoreIfNeeded = useEffectEvent(() => {
    void loadMore();
  });

  const columns = useCatalogColumnCount();
  const gridRef = useRef<HTMLUListElement>(null);
  const scrollMargin = useWindowScrollMargin(gridRef, [
    results.length,
    columns,
    deferredQuery,
    activeFilters.categories?.join(","),
    activeFilters.authors?.join(","),
    activeFilters.shelf,
    activeFilters.available,
    activeFilters.year,
    activeFilters.language,
  ]);
  const virtualize = shouldVirtualizeCatalog(results.length);
  const virtualizer = useWindowVirtualizer({
    count: virtualize ? results.length : 0,
    estimateSize: () => catalogRowEstimate(columns),
    overscan: 14,
    lanes: columns,
    scrollMargin,
    getItemKey: (index) => results[index]?.id ?? index,
  });

  const virtualItems = virtualizer.getVirtualItems();
  const firstVirtualIndex = virtualItems[0]?.index ?? -1;
  const lastVirtualIndex = virtualItems.at(-1)?.index ?? -1;

  useLayoutEffect(() => {
    const root = gridRef.current;
    if (
      !root ||
      columns < 1 ||
      firstVirtualIndex < 0 ||
      lastVirtualIndex < firstVirtualIndex
    ) {
      return;
    }
    for (let index = firstVirtualIndex; index <= lastVirtualIndex; index += 1) {
      const node = root.querySelector<HTMLElement>(`[data-index="${index}"]`);
      if (!node || node.offsetHeight <= 0) continue;
      virtualizer.resizeItem(index, node.offsetHeight);
    }
  }, [columns, firstVirtualIndex, lastVirtualIndex, virtualizer]);
  useEffect(() => {
    if (!virtualize) return;
    const last = virtualItems.at(-1);
    if (!last) return;
    if (last.index >= results.length - 8) {
      loadMoreIfNeeded();
    }
  }, [virtualize, virtualItems, results.length]);
  useCatalogNearEndLoad(!virtualize, hasMore, gridRef, loadMoreIfNeeded);
  const activeShelf = shelfZones.find((item) => item.id === filters.shelf);
  const advancedCount = countAdvancedFilters(filters);
  const hasAnyFilter =
    Boolean(filters.categories?.length) ||
    Boolean(filters.authors?.length) ||
    Boolean(filters.available) ||
    advancedCount > 0 ||
    Boolean(liveQuery.trim());

  const activeTags = [
    filters.year != null
      ? {
          key: "year",
          label: `Rok ${filters.year}`,
          clear: { year: undefined },
        }
      : null,
    filters.language
      ? {
          key: "language",
          label: languageFilterLabel(filters.language),
          clear: { language: undefined },
        }
      : null,
    activeShelf
      ? {
          key: "shelf",
          label: `Trakt ${activeShelf.id}`,
          clear: { shelf: undefined },
        }
      : null,
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    clear: Partial<BooksCatalogFilters>;
  }>;

  return (
    <>
      <ResultsStatus
        count={results.length}
        labelSingular="titul"
        labelPlural="titulov"
        pending={resultsPending}
        query={liveQuery}
      />

      <CatalogBreadcrumb
        items={[{ label: "Katalóg", href: "/books" }, { label: "Knihy" }]}
      />

      <CatalogTopBar
        title="Knižný fond"
        lead="Hľadaj názov alebo tému — kategórie a autorov vyberieš vo filtri (aj viac naraz)."
        defaultQuery={urlQuery}
        defaultCategory={filters.categories?.[0]}
        showCategorySelect={false}
        categories={initialCategories}
        onQueryChange={setLiveQuery}
      />

      <Separator className="mt-10 sm:mt-12" />

      <div className="space-y-4 pt-8 sm:pt-10">
        <BooksCatalogFacets
          filters={filters}
          liveQuery={liveQuery}
          categories={initialCategories}
          authors={initialAuthors}
          filterCount={advancedCount}
          resultCount={results.length}
          resultsPending={resultsPending}
          onOpenAdvanced={() => setFiltersOpen(true)}
          filtersOpen={filtersOpen}
        />

        {activeTags.length > 0 ? (
          <ul className="flex flex-wrap items-center gap-2 px-0.5">
            {activeTags.map((tag) => (
              <li key={tag.key}>
                <button
                  type="button"
                  onClick={() => void setFilters(tag.clear, { history: "push" })}
                  aria-label={`Odstrániť filter ${tag.label}`}
                  className="group inline-flex items-center gap-1.5 border border-rule/90 bg-card/70 py-1 pr-1.5 pl-2.5 text-xs text-ink transition hover:border-sage/45 dark:border-white/12"
                >
                  <span className="font-mono text-[10px] tracking-[0.12em] text-sage uppercase">
                    {tag.key === "year"
                      ? "Rok"
                      : tag.key === "language"
                        ? "Jazyk"
                        : "Trakt"}
                  </span>
                  {tag.label.replace(/^Rok\s+/, "").replace(/^Trakt\s+/, "")}
                  <X
                    className="size-3 text-muted-foreground group-hover:text-ink"
                    aria-hidden
                  />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
          {resultsPending ? (
            <p className="text-sm text-sage" role="status" aria-live="polite">
              Hľadám v katalógu…
            </p>
          ) : hasAnyFilter ? (
            <p className="text-sm text-muted-foreground">
              {liveQuery.trim() ? (
                <>
                  Výsledky pre „{liveQuery.trim()}“
                  {filters.categories?.length ||
                  filters.authors?.length ||
                  filters.available ||
                  advancedCount > 0
                    ? " · s filtrami"
                    : null}
                </>
              ) : (
                "Aktívne filtre — zoznam je zúžený"
              )}
            </p>
          ) : (
            <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
              Celý fond — bez aktívnych filtrov
            </p>
          )}

          {hasAnyFilter ? (
            <button
              type="button"
              onClick={() =>
                void setFilters(
                  {
                    q: undefined,
                    categories: undefined,
                    authors: undefined,
                    shelf: undefined,
                    available: false,
                    year: undefined,
                    language: undefined,
                  },
                  { history: "push" },
                )
              }
              aria-label="Zrušiť všetky filtre a vyhľadávanie"
              className="font-mono text-[11px] tracking-[0.14em] text-sage uppercase underline-offset-4 hover:underline"
            >
              Zrušiť všetko
            </button>
          ) : null}
        </div>
      </div>

      <Activity mode={filtersOpen ? "visible" : "hidden"}>
        <BooksCatalogFiltersDialog
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          applied={filters}
          shelfZones={shelfZones}
          searchQuery={liveQuery}
        />
      </Activity>

      {results.length === 0 && resultsPending ? (
        <div className="mt-8">
          <CatalogSkeleton rows={6} variant="books-grid" />
        </div>
      ) : results.length === 0 ? (
        <CatalogEmpty
          title="Nič sa nenašlo"
          description="Skús iný filter alebo výraz v vyhľadávaní."
          resetHref="/books"
        />
      ) : virtualize ? (
        <VirtualList
          ref={gridRef}
          className={`relative mt-8 pb-16 transition-opacity duration-200 ${resultsPending ? "opacity-55" : "opacity-100"}`}
          $height={virtualizer.getTotalSize()}
          aria-busy={resultsPending || undefined}
          aria-label={`Výsledky kníh, ${results.length} načítaných`}
        >
          {virtualItems.map((virtualItem) => {
            const book = results[virtualItem.index];
            if (!book) return null;
            const index = virtualItem.index;
            return (
              <VirtualRow
                key={book.id}
                data-index={index}
                ref={virtualizer.measureElement}
                className="absolute top-0 p-1.5 sm:p-2 md:p-2.5"
                $start={virtualItem.start - scrollMargin}
                $widthPct={100 / columns}
                $leftPct={(virtualItem.lane * 100) / columns}
                {...catalogItemA11y(index, results.length)}
              >
                <span className="sr-only">
                  {catalogItemPositionLabel(index, results.length)}
                </span>
                <BookCard book={book} />
              </VirtualRow>
            );
          })}
        </VirtualList>
      ) : (
        <ul
          ref={gridRef}
          className={`mt-8 grid pb-16 transition-opacity duration-200 ${resultsPending ? "opacity-55" : "opacity-100"}`}
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          }}
          aria-busy={resultsPending || undefined}
          aria-label={`Výsledky kníh, ${results.length} načítaných`}
        >
          {results.map((book, index) => (
            <li
              key={book.id}
              data-index={index}
              className="p-1.5 sm:p-2 md:p-2.5"
              {...catalogItemA11y(index, results.length)}
            >
              <span className="sr-only">
                {catalogItemPositionLabel(index, results.length)}
              </span>
              <BookCard book={book} />
            </li>
          ))}
        </ul>
      )}

      <CatalogLoadMore
        hasMore={hasMore}
        loadingMore={loadingMore}
        loadedCount={results.length}
        onLoadMore={() => void loadMore()}
        itemLabel="titulov"
        loadingLabel="Načítavam ďalšie tituly…"
        ariaLabel="Načítať ďalšie tituly"
      />
    </>
  );
}
