"use client";

import type { RefObject } from "react";
import { useEffect, useEffectEvent } from "react";

/** Infinite-scroll companion for fully rendered catalog lists. */
export function useCatalogNearEndLoad(
  enabled: boolean,
  hasMore: boolean,
  rootRef: RefObject<HTMLElement | null>,
  onLoadMore: () => void,
) {
  const loadMore = useEffectEvent(onLoadMore);

  useEffect(() => {
    if (!enabled || !hasMore) return;

    const check = () => {
      const root = rootRef.current;
      if (!root) return;
      if (root.getBoundingClientRect().bottom <= window.innerHeight + 520) {
        loadMore();
      }
    };

    window.addEventListener("scroll", check, { passive: true });
    check();
    return () => window.removeEventListener("scroll", check);
  }, [enabled, hasMore, rootRef]);
}
