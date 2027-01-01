import { describe, expect, it } from "vitest";
import {
  CATALOG_A11Y_FULL_LIST_MAX,
  catalogItemA11y,
  catalogItemPositionLabel,
  shouldVirtualizeCatalog,
} from "@/lib/a11y/catalog-list";

describe("catalog list accessibility", () => {
  it("keeps the first loaded pages in the full accessibility tree", () => {
    expect(shouldVirtualizeCatalog(24)).toBe(false);
    expect(shouldVirtualizeCatalog(CATALOG_A11Y_FULL_LIST_MAX)).toBe(false);
    expect(shouldVirtualizeCatalog(CATALOG_A11Y_FULL_LIST_MAX + 1)).toBe(true);
  });

  it("exposes 1-based position and loaded set size", () => {
    expect(catalogItemA11y(2, 24)).toEqual({
      "aria-posinset": 3,
      "aria-setsize": 24,
    });
  });

  it("announces Slovak list position", () => {
    expect(catalogItemPositionLabel(2, 40)).toBe("3 z 40");
  });
});
