"use client";

import { useEffect } from "react";

const INTERACTIVE = [
  "button",
  "[role='button']",
  "[role='tab']",
  "[role='menuitem']",
  "[role='option']",
  "[role='switch']",
  "[role='checkbox']",
  "[role='radio']",
  "[data-slot='button']",
  "[data-slot='select-trigger']",
  "[data-slot='checkbox']",
  "[data-slot='dialog-trigger']",
  "[data-slot='dialog-close']",
  "summary",
  ".apple-press",
  ".MuiButtonBase-root",
  "input:not([type='hidden'])",
  "textarea",
  "select",
].join(",");

function isDisabled(el: HTMLElement): boolean {
  if (
    el.matches(
      ":disabled, [disabled], [data-disabled], [aria-disabled='true'], .Mui-disabled",
    )
  ) {
    return true;
  }
  return Boolean(
    el.closest("[data-disabled], [aria-disabled='true'], fieldset:disabled"),
  );
}

function interactiveFrom(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest(INTERACTIVE);
  if (!(el instanceof HTMLElement) || isDisabled(el)) return null;
  return el;
}

function flash(el: HTMLElement) {
  el.removeAttribute("data-clicked");
  void el.offsetWidth;
  el.setAttribute("data-clicked", "");
  window.setTimeout(() => {
    el.removeAttribute("data-clicked");
  }, 420);
}

export function ControlFeedback() {
  useEffect(() => {
    const pressed = new Set<HTMLElement>();

    const clearPressed = () => {
      for (const el of pressed) {
        el.removeAttribute("data-pressed");
      }
      pressed.clear();
    };

    const onPointerDown = (event: PointerEvent) => {
      const el = interactiveFrom(event.target);
      if (!el) return;
      el.setAttribute("data-pressed", "");
      pressed.add(el);
    };

    const onPointerUp = (event: PointerEvent) => {
      const el = interactiveFrom(event.target);
      clearPressed();
      if (!el) return;
      flash(el);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Enter") return;
      const el = interactiveFrom(event.target);
      if (!el) return;
      el.setAttribute("data-pressed", "");
      pressed.add(el);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Enter") return;
      const el = interactiveFrom(event.target);
      clearPressed();
      if (!el) return;
      flash(el);
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("pointercancel", clearPressed, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keyup", onKeyUp, true);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerup", onPointerUp, true);
      document.removeEventListener("pointercancel", clearPressed, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("keyup", onKeyUp, true);
    };
  }, []);

  return null;
}
