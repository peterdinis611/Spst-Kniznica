"use client";

import { useLayoutEffect } from "react";
import { useMediaQuery } from "@mui/material";
import { useTheme as useNextTheme } from "next-themes";
import { useTheme as useRaTheme, useThemesContext } from "react-admin";

function applyHtmlTheme(mode: "light" | "dark") {
  const root = document.documentElement;
  root.classList.toggle("dark", mode === "dark");
  root.classList.toggle("light", mode === "light");
  root.style.colorScheme = mode;
}

/**
 * Keep react-admin light/dark in sync with next-themes (`.dark` on <html>).
 * `useTheme()` must use the same default as ThemeProvider / ToggleThemeButton,
 * otherwise an empty RaStore falls back to prefers-color-scheme and desyncs.
 * The html class is applied immediately so Tailwind tokens cannot stay on the
 * opposite palette from the MUI chrome.
 */
export function AdminThemeSync() {
  const { darkTheme, defaultTheme } = useThemesContext();
  const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)", {
    noSsr: true,
  });
  const [raTheme] = useRaTheme(
    defaultTheme || (prefersDarkMode && darkTheme ? "dark" : "light"),
  );
  const { setTheme } = useNextTheme();

  useLayoutEffect(() => {
    if (raTheme === "dark" || raTheme === "light") {
      applyHtmlTheme(raTheme);
      setTheme(raTheme);
    }
  }, [raTheme, setTheme]);

  return null;
}
