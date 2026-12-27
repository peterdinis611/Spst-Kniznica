import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { ToastBody } from "@/components/toast/ToastBody";

describe("ToastBody", () => {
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
  });

  function mount(node: ReactNode) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(node);
    });
  }

  it("renders a plain message when no book or meta is passed", () => {
    mount(<ToastBody message="Lístok nájdeš v knižnici." />);
    expect(container.textContent).toContain("Lístok nájdeš v knižnici.");
    expect(container.querySelector(".toast-book")).toBeNull();
  });

  it("renders animated book, author, message and meta chips", () => {
    mount(
      <ToastBody
        book={{
          title: "1984",
          author: "George Orwell",
          accent: "#4d7356",
          motion: "shelve",
        }}
        message="Lístok nájdeš v časti Moja knižnica."
        meta={[
          { label: "Termín", value: "10. 1. 2027" },
          { label: "Lístok", value: "a1b2c3d4" },
        ]}
      />,
    );

    const book = container.querySelector(".toast-book");
    expect(book?.classList.contains("toast-book--shelve")).toBe(true);
    expect(container.textContent).toContain("1984");
    expect(container.textContent).toContain("George Orwell");
    expect(container.textContent).toContain("Lístok nájdeš v časti Moja knižnica.");
    expect(container.textContent).toContain("Termín");
    expect(container.textContent).toContain("10. 1. 2027");
    expect(container.querySelector(".toast-book__shelf")).not.toBeNull();
  });
});
