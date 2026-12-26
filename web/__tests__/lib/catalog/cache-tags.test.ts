import { describe, expect, it } from "vitest";
import {
  authorCacheTag,
  bookCacheTag,
  catalogTagsForMutation,
  categoryCacheTag,
} from "@/lib/catalog/cache-tags";

describe("catalogTagsForMutation", () => {
  it("ignores reads", () => {
    expect(catalogTagsForMutation("/api/books", "GET")).toEqual([]);
  });

  it("expires book lists and a concrete title", () => {
    expect(
      catalogTagsForMutation(
        "api/books/11111111-1111-1111-1111-111111111111",
        "PUT",
      ),
    ).toEqual(
      expect.arrayContaining([
        "catalog",
        "books",
        "sitemap",
        bookCacheTag("11111111-1111-1111-1111-111111111111"),
      ]),
    );
  });

  it("expires authors, categories, and loan-driven availability", () => {
    expect(catalogTagsForMutation("/api/authors", "POST")).toEqual(
      expect.arrayContaining(["catalog", "authors", "books", "sitemap"]),
    );
    expect(
      catalogTagsForMutation(
        "/api/categories/22222222-2222-2222-2222-222222222222",
        "PATCH",
      ),
    ).toEqual(
      expect.arrayContaining([
        "categories",
        categoryCacheTag("22222222-2222-2222-2222-222222222222"),
      ]),
    );
    expect(
      catalogTagsForMutation(
        "/api/authors/33333333-3333-3333-3333-333333333333",
        "DELETE",
      ),
    ).toEqual(
      expect.arrayContaining([
        authorCacheTag("33333333-3333-3333-3333-333333333333"),
      ]),
    );
    expect(
      catalogTagsForMutation(
        "/api/bookings/44444444-4444-4444-4444-444444444444/checkout",
        "POST",
      ),
    ).toEqual(expect.arrayContaining(["catalog", "books"]));
  });

  it("leaves unrelated staff writes untagged", () => {
    expect(catalogTagsForMutation("/api/admin/tickets", "PATCH")).toEqual([]);
    expect(catalogTagsForMutation("/api/cache/invalidate", "POST")).toEqual([]);
    expect(
      catalogTagsForMutation("/api/bookings/favorites", "POST"),
    ).toEqual([]);
    expect(catalogTagsForMutation("/api/bookings/policy", "PUT")).toEqual([]);
    expect(catalogTagsForMutation("/api/books/summaries", "POST")).toEqual([]);
  });
});
