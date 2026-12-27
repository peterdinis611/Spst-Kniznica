"use client";

import type {
  ReactNode,
} from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const CLASS = "christmas";

type FestiveAppearanceValue = {
  christmasThemeEnabled: boolean;
  setChristmasThemeEnabled: (enabled: boolean) => void;
};

const FestiveAppearanceContext = createContext<FestiveAppearanceValue>({
  christmasThemeEnabled: false,
  setChristmasThemeEnabled: () => {},
});

export function FestiveAppearanceProvider({
  initialEnabled,
  children,
}: {
  initialEnabled: boolean;
  children: ReactNode;
}) {
  const [christmasThemeEnabled, setEnabled] = useState(initialEnabled);

  useEffect(() => {
    setEnabled(initialEnabled);
  }, [initialEnabled]);

  useEffect(() => {
    document.documentElement.classList.toggle(CLASS, christmasThemeEnabled);
    return () => {
      document.documentElement.classList.remove(CLASS);
    };
  }, [christmasThemeEnabled]);

  const setChristmasThemeEnabled = useCallback((enabled: boolean) => {
    setEnabled(enabled);
  }, []);

  const value = useMemo(
    () => ({ christmasThemeEnabled, setChristmasThemeEnabled }),
    [christmasThemeEnabled, setChristmasThemeEnabled],
  );

  return (
    <FestiveAppearanceContext.Provider value={value}>
      {children}
    </FestiveAppearanceContext.Provider>
  );
}

export function useFestiveAppearance() {
  return useContext(FestiveAppearanceContext);
}
