import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { CoverImage } from "@/components/catalog/CoverImage";

const SRC = "https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg";

function setNaturalSize(img: HTMLImageElement, width: number, height: number) {
  Object.defineProperty(img, "naturalWidth", { configurable: true, value: width });
  Object.defineProperty(img, "naturalHeight", {
    configurable: true,
    value: height,
  });
}

describe("CoverImage", () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container.remove();
  });

  it("shows the library plate while the photograph loads", () => {
    act(() => {
      root?.render(
        <CoverImage src={SRC} alt="Obálka: 1984" title="1984" author="George Orwell" />,
      );
    });

    expect(container.querySelector(".cover-image__kicker")?.textContent).toBe(
      "Obálka",
    );
    expect(container.textContent).toContain("1984");
    expect(container.querySelector("figure")?.getAttribute("data-state")).toBe(
      "loading",
    );
    expect(container.querySelector("img")?.getAttribute("src")).toContain(
      "default=false",
    );
  });

  it("reveals the photograph after a real cover loads", () => {
    act(() => {
      root?.render(
        <CoverImage src={SRC} alt="Obálka: 1984" title="1984" author="George Orwell" />,
      );
    });

    const img = container.querySelector("img");
    expect(img).toBeTruthy();
    if (!img) return;
    setNaturalSize(img, 320, 480);

    act(() => {
      img.dispatchEvent(new Event("load"));
    });

    expect(container.querySelector("figure")?.getAttribute("data-state")).toBe(
      "loaded",
    );
  });

  it("falls back when Open Library returns a blank pixel", () => {
    act(() => {
      root?.render(
        <CoverImage
          src={SRC}
          alt="Obálka: 1984"
          title="1984"
          fallback={<p>Náhradná obálka</p>}
        />,
      );
    });

    const img = container.querySelector("img");
    expect(img).toBeTruthy();
    if (!img) return;
    setNaturalSize(img, 1, 1);

    act(() => {
      img.dispatchEvent(new Event("load"));
    });

    expect(container.textContent).toContain("Náhradná obálka");
    expect(container.querySelector("img")).toBeNull();
  });
});
