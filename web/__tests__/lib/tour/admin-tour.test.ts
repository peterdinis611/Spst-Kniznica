import { afterEach, describe, expect, it } from "vitest";
import {
  isTourTargetVisible,
  visibleAdminTourSteps,
} from "@/lib/tour/admin-tour";

describe("admin tour helpers", () => {
  const originalRect = HTMLElement.prototype.getBoundingClientRect;

  afterEach(() => {
    document.body.innerHTML = "";
    HTMLElement.prototype.getBoundingClientRect = originalRect;
  });

  it("keeps only visible admin tour targets", () => {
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
      <div data-tour="admin-menu" style="width: 180px; height: 400px;"></div>
      <div data-tour="admin-dashboard" style="width: 0; height: 0;"></div>
      <button data-tour="admin-tour-trigger" style="width: 32px; height: 32px;"></button>
    `;

    expect(isTourTargetVisible('[data-tour="admin-menu"]')).toBe(true);
    expect(isTourTargetVisible('[data-tour="admin-dashboard"]')).toBe(false);
    expect(
      visibleAdminTourSteps().map((step) => step.element),
    ).toEqual([
      '[data-tour="admin-menu"]',
      '[data-tour="admin-tour-trigger"]',
    ]);
  });
});
