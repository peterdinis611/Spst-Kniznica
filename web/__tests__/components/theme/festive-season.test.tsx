import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { FestiveSeason } from "@/components/theme/festive-season";

vi.mock("@/lib/theme/festive", () => ({
  isFestiveSeason: vi.fn(),
}));

import { isFestiveSeason } from "@/lib/theme/festive";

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
    vi.mocked(isFestiveSeason).mockReset();
  });

  function mount() {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(<FestiveSeason />);
    });
  }

  it("adds christmas class when season is active and clears on unmount", () => {
    vi.mocked(isFestiveSeason).mockReturnValue(true);
    mount();
    expect(document.documentElement.classList.contains("christmas")).toBe(true);
    act(() => {
      root!.unmount();
    });
    root = null;
    expect(document.documentElement.classList.contains("christmas")).toBe(false);
  });

  it("does not add christmas class out of season", () => {
    vi.mocked(isFestiveSeason).mockReturnValue(false);
    mount();
    expect(document.documentElement.classList.contains("christmas")).toBe(false);
  });
});
