"use client";

import type { RefObject } from "react";
import { useLayoutEffect, useState } from "react";

/** Document offset of a list root for `useWindowVirtualizer` scrollMargin. */
export function useWindowScrollMargin(
  ref: RefObject<HTMLElement | null>,
  deps: readonly unknown[] = [],
) {
  const [margin, setMargin] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      setMargin(el.getBoundingClientRect().top + window.scrollY);
    };
    update();

    const ro = new ResizeObserver(update);
    ro.observe(document.documentElement);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, deps);

  return margin;
}
