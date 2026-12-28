"use client";

import { useEffect, useEffectEvent, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useDebouncedCallback } from "@tanstack/react-pacer";
import { useQueryStates } from "nuqs";
import { parseAsString } from "nuqs";
import { Search } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseAsIdList } from "@/lib/catalog/catalog-url";

type CatalogSearchCategory = {
  id: string;
  name: string;
};

type CatalogSearchProps = {
  /** Base path for query sync (defaults to current pathname) */
  action?: string;
  defaultQuery?: string;
  defaultCategory?: string;
  placeholder?: string;
  showCategory?: boolean;
  categories?: CatalogSearchCategory[];
  /** Extra query keys to preserve/set (e.g. authors `letter`). */
  hiddenFields?: Record<string, string>;
  onQueryChange?: (query: string) => void;
  debounceMs?: number;
};

const searchParsers = {
  q: parseAsString,
  category: parseAsIdList,
  letter: parseAsString,
};

export function CatalogSearch({
  action,
  defaultQuery = "",
  defaultCategory = "",
  placeholder = "Názov, autor alebo téma…",
  showCategory = true,
  categories = [],
  hiddenFields,
  onQueryChange,
  debounceMs = 180,
}: CatalogSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const basePath = action ?? pathname;
  const samePath = basePath === pathname;
  const [, startTransition] = useTransition();

  const [urlState, setUrlState] = useQueryStates(searchParsers, {
    history: "replace",
    scroll: false,
  });

  const [query, setQuery] = useState(defaultQuery);
  const [category, setCategory] = useState(defaultCategory);

  const emitQuery = useEffectEvent((value: string) => {
    onQueryChange?.(value);
  });

  useEffect(() => {
    setQuery(defaultQuery);
    emitQuery(defaultQuery);
  }, [defaultQuery]);

  useEffect(() => {
    setCategory(defaultCategory);
  }, [defaultCategory]);

  const syncUrl = (nextQuery: string, nextCategory: string, replace: boolean) => {
    const trimmed = nextQuery.trim();
    const letter = hiddenFields?.letter?.trim() || null;
    const categoryIds = showCategory
      ? nextCategory
        ? [nextCategory]
        : null
      : undefined;

    startTransition(() => {
      if (samePath) {
        void setUrlState(
          {
            q: trimmed || null,
            ...(showCategory ? { category: categoryIds } : {}),
            ...(hiddenFields && "letter" in hiddenFields ? { letter } : {}),
          },
          { history: replace ? "replace" : "push", scroll: false },
        );
        return;
      }

      const params = new URLSearchParams();
      if (trimmed) params.set("q", trimmed);
      if (showCategory && nextCategory) params.set("category", nextCategory);
      if (hiddenFields) {
        for (const [key, value] of Object.entries(hiddenFields)) {
          if (value) params.set(key, value);
        }
      }
      const qs = params.toString();
      const href = qs ? `${basePath}?${qs}` : basePath;
      if (replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    });
  };

  const debouncedSync = useDebouncedCallback(
    (value: string, nextCategory: string) => {
      syncUrl(value, nextCategory, true);
    },
    { wait: debounceMs },
  );

  const handleQueryChange = (value: string) => {
    setQuery(value);
    onQueryChange?.(value);
    debouncedSync(value, category);
  };

  const handleSubmit = (formData: FormData) => {
    const nextQuery = String(formData.get("q") ?? query);
    const nextCategory = String(formData.get("category") ?? category);
    setQuery(nextQuery);
    if (showCategory) setCategory(nextCategory);
    onQueryChange?.(nextQuery);
    syncUrl(nextQuery, nextCategory, false);
  };

  const syncDraftFromUrl = useEffectEvent((fromUrl: string) => {
    if (fromUrl !== query && document.activeElement?.id !== "catalog-q") {
      setQuery(fromUrl);
      emitQuery(fromUrl);
    }
  });

  useEffect(() => {
    if (!samePath) return;
    syncDraftFromUrl(urlState.q ?? "");
  }, [samePath, urlState.q]);

  return (
    <form
      action={handleSubmit}
      className="flex w-full flex-col gap-3 sm:flex-row sm:items-stretch"
      role="search"
      aria-label="Vyhľadávanie v katalógu"
      data-tour="catalog-search"
    >
      <div className="min-w-0 flex-1">
        <Label htmlFor="catalog-q" className="sr-only">
          Hľadanie
        </Label>
        <div className="flex overflow-hidden rounded-full border border-rule bg-paper-deep focus-within:border-ink focus-within:ring-2 focus-within:ring-accent/60 dark:border-white/15 dark:focus-within:border-accent">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.7}
              aria-hidden
            />
            <Input
              id="catalog-q"
              name="q"
              type="search"
              value={query}
              onValueChange={handleQueryChange}
              placeholder={placeholder}
              autoComplete="off"
              aria-label="Vyhľadávanie v katalógu"
              className="h-12 rounded-none border-0 bg-transparent pr-3 pl-11 shadow-none focus-visible:ring-0"
            />
          </div>
          <Button
            type="submit"
            className="h-12 shrink-0 rounded-none rounded-r-full bg-accent px-5 text-accent-foreground hover:bg-accent-deep sm:px-6"
          >
            Hľadať
          </Button>
        </div>
      </div>

      {showCategory ? (
        <div className="w-full sm:w-48">
          <Label htmlFor="catalog-category" className="sr-only">
            Kategória
          </Label>
          <select
            id="catalog-category"
            name="category"
            value={category}
            onChange={(event) => {
              const next = event.target.value;
              setCategory(next);
              syncUrl(query, next, true);
            }}
            className="border-rule bg-paper-deep h-12 w-full rounded-full border px-4 text-sm outline-none focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-accent/60 dark:border-white/15"
          >
            <option value="">Všetky kategórie</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </form>
  );
}
