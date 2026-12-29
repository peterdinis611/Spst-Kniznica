import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { HtmlObjectPreview } from "@/lib/html-object-preview";

describe("HtmlObjectPreview", () => {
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

  it("renders an object with a blob URL for the HTML document", async () => {
    await act(async () => {
      root?.render(
        <HtmlObjectPreview
          html="<!doctype html><html><body><p>Ahoj</p></body></html>"
          title="Náhľad listu"
          className="h-72 w-full"
        />,
      );
    });

    const preview = container.querySelector("object");
    expect(preview).not.toBeNull();
    expect(preview?.getAttribute("type")).toBe("text/html");
    expect(preview?.getAttribute("data")).toMatch(/^blob:/);
    expect(preview?.getAttribute("title")).toBe("Náhľad listu");
  });
});
