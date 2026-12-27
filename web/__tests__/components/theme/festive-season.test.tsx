import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { FestiveAppearanceProvider } from "@/components/theme/festive-appearance";
import { FestiveSeason } from "@/components/theme/festive-season";

describe("FestiveSeason", () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    document.documentElement.classList.remove("christmas");
  });

  function mount(enabled: boolean) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(
        <FestiveAppearanceProvider initialEnabled={enabled}>
          <FestiveSeason />
        </FestiveAppearanceProvider>,
      );
    });
  }

  it("adds christmas class when admin enabled the theme and clears on unmount", () => {
    mount(true);
    expect(document.documentElement.classList.contains("christmas")).toBe(true);
    act(() => {
      root!.unmount();
    });
    root = null;
    expect(document.documentElement.classList.contains("christmas")).toBe(false);
  });

  it("keeps the default theme when christmas is off", () => {
    mount(false);
    expect(document.documentElement.classList.contains("christmas")).toBe(false);
  });
});
