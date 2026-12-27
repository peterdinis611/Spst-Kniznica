"use client";

import { useEffect } from "react";
import { useFestiveAppearance } from "@/components/theme/festive-appearance";

const CLASS = "christmas";

/** Keeps the `christmas` class on <html> in sync with the admin appearance flag. */
export function FestiveSeason() {
  const { christmasThemeEnabled } = useFestiveAppearance();

  useEffect(() => {
    document.documentElement.classList.toggle(CLASS, christmasThemeEnabled);
    return () => {
      document.documentElement.classList.remove(CLASS);
    };
  }, [christmasThemeEnabled]);

  return null;
}
