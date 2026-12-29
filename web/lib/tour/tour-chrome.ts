import type { DriveStep, PopoverDOM } from "driver.js";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function isTourTargetVisible(selector: string): boolean {
  const el = document.querySelector(selector);
  if (!(el instanceof HTMLElement)) return false;
  if (el.hidden) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/** Keep the dim overlay visible even if the driver fade stalls. */
export function settleTourOverlay(reduceMotion: boolean) {
  const apply = () => {
    const overlay = document.querySelector<SVGElement>(".driver-overlay");
    if (!overlay) return;
    overlay.style.opacity = "1";
  };
  if (reduceMotion) {
    apply();
    return;
  }
  window.setTimeout(apply, 480);
}

export function visibleTourSteps(
  steps: Array<DriveStep & { element: string }>,
): Array<DriveStep & { element: string }> {
  return steps.filter((step) => isTourTargetVisible(step.element));
}

type DecorateOpts = {
  index: number;
  total: number;
  kicker?: string;
};

/** Progress rail, kicker, keyboard hint, and enter motion for the SPST popover. */
export function decorateTourPopover(
  popover: PopoverDOM,
  { index, total, kicker }: DecorateOpts,
) {
  const wrapper = popover.wrapper;
  const reduceMotion = prefersReducedMotion();

  wrapper.classList.remove("spst-tour-enter");
  void wrapper.offsetWidth;
  wrapper.classList.toggle("spst-tour-enter", !reduceMotion);
  wrapper.dataset.tourStep = String(index + 1);

  let rail = wrapper.querySelector<HTMLElement>(".spst-tour-rail");
  if (!rail) {
    rail = document.createElement("div");
    rail.className = "spst-tour-rail";
    rail.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.className = "spst-tour-rail__fill";
    rail.appendChild(fill);
    wrapper.insertBefore(rail, wrapper.firstChild);
  }
  const fill = rail.querySelector<HTMLElement>(".spst-tour-rail__fill");
  if (fill) {
    fill.style.width = `${Math.round(((index + 1) / Math.max(total, 1)) * 100)}%`;
  }

  let kickerEl = wrapper.querySelector<HTMLElement>(".spst-tour-kicker");
  if (!kickerEl) {
    kickerEl = document.createElement("p");
    kickerEl.className = "spst-tour-kicker";
    popover.title.before(kickerEl);
  }
  kickerEl.textContent = kicker ?? `Krok ${index + 1}`;

  let hint = wrapper.querySelector<HTMLElement>(".spst-tour-hint");
  if (!hint) {
    hint = document.createElement("p");
    hint.className = "spst-tour-hint";
    popover.footer.after(hint);
  }
  const remaining = total - (index + 1);
  const remainingLabel =
    remaining === 1
      ? "1 krok"
      : remaining >= 2 && remaining <= 4
        ? `${remaining} kroky`
        : `${remaining} krokov`;
  hint.textContent =
    remaining <= 0
      ? "Esc zatvorí prehliadku"
      : `Ešte ${remainingLabel} · šípky posúvajú · Esc zatvorí`;

  popover.closeButton.setAttribute("aria-label", "Zavrieť prehliadku");

  const first = index <= 0;
  popover.previousButton.hidden = first;
  popover.previousButton.style.display = first ? "none" : "";
  popover.previousButton.setAttribute("aria-hidden", first ? "true" : "false");
}

export function tourPopoverChrome(
  steps: Array<DriveStep & { element: string }>,
  kickers: Record<string, string>,
) {
  return (popover: PopoverDOM, opts: { index: number | undefined }) => {
    const index = opts.index ?? 0;
    const step = steps[index];
    decorateTourPopover(popover, {
      index,
      total: steps.length,
      kicker: step ? kickers[step.element] : undefined,
    });
  };
}
