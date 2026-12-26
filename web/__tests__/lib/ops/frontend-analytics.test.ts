import { describe, expect, it } from "vitest";
import {
  bookIdFromPath,
  sanitizeFrontendAnalyticsPayload,
  shouldSkipAnalyticsPath,
} from "@/lib/ops/frontend-analytics";

describe("sanitizeFrontendAnalyticsPayload", () => {
  it("keeps a public catalog search", () => {
    expect(
      sanitizeFrontendAnalyticsPayload({
        path: "/books",
        query: "fyzika",
      }),
    ).toEqual({
      kind: "search",
      path: "/books",
      query: "fyzika",
      bookId: undefined,
      referrerHost: undefined,
      source: "web",
    });
  });

  it("drops admin and api paths", () => {
    expect(sanitizeFrontendAnalyticsPayload({ path: "/admin" })).toBeNull();
    expect(sanitizeFrontendAnalyticsPayload({ path: "/api/books" })).toBeNull();
    expect(shouldSkipAnalyticsPath("/admin#/tools")).toBe(true);
  });

  it("reads a book id from the detail path", () => {
    expect(
      bookIdFromPath("/books/c3333333-3333-4333-8333-33333333301b"),
    ).toBe("c3333333-3333-4333-8333-33333333301b");
    expect(
      sanitizeFrontendAnalyticsPayload({
        path: "/books/c3333333-3333-4333-8333-33333333301b",
      })?.kind,
    ).toBe("book_view");
  });
});
