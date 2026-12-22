import { describe, expect, it } from "vitest";
import {
  bookOnlineSearchLinks,
  existenceVerdict,
  lookupExistPath,
  type BookExistenceLookupResult,
} from "@/lib/admin/book-existence";

function sample(
  patch: Partial<BookExistenceLookupResult>,
): BookExistenceLookupResult {
  return {
    query: "Hobbit",
    catalogExists: false,
    catalogTotal: 0,
    catalogMatches: [],
    onlineExists: false,
    onlineUnavailable: false,
    onlineMatches: [],
    onlineLinks: [],
    ...patch,
  };
}

describe("existenceVerdict", () => {
  it("marks a title that is in the fond and online", () => {
    expect(
      existenceVerdict(sample({ catalogExists: true, onlineExists: true })).title,
    ).toBe("Je vo fonde aj online");
  });

  it("marks an online-only title", () => {
    expect(existenceVerdict(sample({ onlineExists: true })).tone).toBe("online");
  });

  it("marks a complete miss", () => {
    expect(existenceVerdict(sample({})).tone).toBe("missing");
  });
});

describe("lookupExistPath", () => {
  it("encodes the query", () => {
    expect(lookupExistPath(" Pán prsteňov ")).toBe(
      "/api/books/lookup/exist?q=P%C3%A1n%20prste%C5%88ov",
    );
  });
});

describe("bookOnlineSearchLinks", () => {
  it("builds isbn links for Open Library and WorldCat", () => {
    const links = bookOnlineSearchLinks({ isbn: "978-0-261-10221-7" });
    expect(links.map((l) => l.label)).toEqual([
      "Open Library",
      "Google Books",
      "WorldCat",
    ]);
    expect(links[0]?.href).toBe("https://openlibrary.org/isbn/9780261102217");
  });
});
