import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { BookOnlineLinks } from "@/components/admin/BookOnlineLinks";

describe("BookOnlineLinks", () => {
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

  it("renders nothing without isbn or title", () => {
    act(() => {
      root!.render(<BookOnlineLinks />);
    });
    expect(container.textContent).toBe("");
  });

  it("renders catalog links for an isbn", () => {
    act(() => {
      root!.render(
        <BookOnlineLinks isbn="9780261102217" title="The Hobbit" />,
      );
    });

    expect(container.textContent).toContain("Overiť online");
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.href);
    expect(hrefs).toEqual([
      "https://openlibrary.org/isbn/9780261102217",
      "https://www.google.com/search?tbm=bks&q=The%20Hobbit%209780261102217",
      "https://www.worldcat.org/isbn/9780261102217",
    ]);
    expect(
      [...container.querySelectorAll("a")].every(
        (a) => a.target === "_blank" && a.rel === "noreferrer",
      ),
    ).toBe(true);
  });
});
