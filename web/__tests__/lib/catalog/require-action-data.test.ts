import { describe, expect, it } from "vitest";
import { requireCatalogActionData } from "@/lib/catalog/require-action-data";

describe("requireCatalogActionData", () => {
  it("returns successful action data", () => {
    expect(
      requireCatalogActionData({ data: { items: [] } }, "fallback"),
    ).toEqual({ items: [] });
  });

  it("throws the action serverError when the gateway is down", () => {
    expect(() =>
      requireCatalogActionData(
        { serverError: "API nedostupné (sieť / gateway): /api/books" },
        "fallback",
      ),
    ).toThrow(/API nedostupné/);
  });

  it("throws the fallback when the action returns nothing", () => {
    expect(() => requireCatalogActionData(undefined, "Katalóg chýba")).toThrow(
      "Katalóg chýba",
    );
  });
});
