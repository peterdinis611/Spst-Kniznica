"use client";

import { useEffect, useState } from "react";

/** Matches books catalog grid: 2 → sm:3 → lg:4. */
export function useCatalogColumnCount() {
  const [columns, setColumns] = useState(2);

  useEffect(() => {
    const sm = window.matchMedia("(min-width: 640px)");
    const lg = window.matchMedia("(min-width: 1024px)");

    const sync = () => {
      if (lg.matches) setColumns(4);
      else if (sm.matches) setColumns(3);
      else setColumns(2);
    };

    sync();
    sm.addEventListener("change", sync);
    lg.addEventListener("change", sync);
    window.addEventListener("resize", sync);
    return () => {
      sm.removeEventListener("change", sync);
      lg.removeEventListener("change", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  return columns;
}
