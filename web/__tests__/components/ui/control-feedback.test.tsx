import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { ControlFeedback } from "@/components/ui/control-feedback";

describe("ControlFeedback", () => {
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

  function mount() {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(
        <>
          <ControlFeedback />
          <button type="button">Požičať</button>
          <button type="button" disabled>
            Nedostupné
          </button>
        </>,
      );
    });
  }

  it("marks a button as clicked after pointer release", () => {
    mount();
    const button = container.querySelector("button");
    expect(button).toBeTruthy();
    act(() => {
      button?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    });
    expect(button?.hasAttribute("data-pressed")).toBe(true);
    act(() => {
      button?.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    });
    expect(button?.hasAttribute("data-pressed")).toBe(false);
    expect(button?.hasAttribute("data-clicked")).toBe(true);
  });

  it("ignores disabled controls", () => {
    mount();
    const disabled = container.querySelector("button[disabled]");
    act(() => {
      disabled?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      disabled?.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    });
    expect(disabled?.hasAttribute("data-clicked")).toBe(false);
  });
});
