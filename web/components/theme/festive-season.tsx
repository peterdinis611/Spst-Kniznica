"use client";

import { useEffect } from "react";
import { isFestiveSeason } from "@/lib/theme/festive";

const CLASS = "christmas";

/** Applies seasonal `christmas` class on <html> site-wide (no snow). */
export function FestiveSeason() {
  useEffect(() => {
    const on = isFestiveSeason();
    document.documentElement.classList.toggle(CLASS, on);
    return () => {
      document.documentElement.classList.remove(CLASS);
    };
  }, []);

  return null;
}
