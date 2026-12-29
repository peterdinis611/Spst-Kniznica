import { afterEach, describe, expect, it } from "vitest";
import { visibleAppTourSteps } from "@/lib/tour/app-tour";
import { isTourTargetVisible } from "@/lib/tour/tour-chrome";

describe("app tour helpers", () => {
  const originalRect = HTMLElement.prototype.getBoundingClientRect;

  afterEach(() => {
    document.body.innerHTML = "";
    HTMLElement.prototype.getBoundingClientRect = originalRect;
  });

  it("keeps only visible app tour targets", () => {
    HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect() {
      const width = Number.parseFloat(this.style.width) || 0;
      const height = Number.parseFloat(this.style.height) || 0;
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        bottom: height,
        right: width,
        width,
        height,
        toJSON() {
          return {};
        },
      };
    };

    document.body.innerHTML = `
      <a data-tour="brand" style="width: 160px; height: 32px;"></a>
      <nav data-tour="nav" style="width: 0; height: 0;"></nav>
      <form data-tour="hero-search" style="width: 280px; height: 56px;"></form>
      <button data-tour="tour-trigger" style="width: 32px; height: 32px;"></button>
    `;

    expect(isTourTargetVisible('[data-tour="brand"]')).toBe(true);
    expect(isTourTargetVisible('[data-tour="nav"]')).toBe(false);
    expect(visibleAppTourSteps().map((step) => step.element)).toEqual([
      '[data-tour="brand"]',
      '[data-tour="hero-search"]',
      '[data-tour="tour-trigger"]',
    ]);
  });
});
