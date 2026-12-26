import { describe, expect, it } from "vitest";
import type { BookExistenceLookupResult } from "@/lib/admin/book-existence";
import {
  bookOnlineSearchLinks,
  existenceVerdict,
  lookupExistPath,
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
    const verdict = existenceVerdict(
      sample({ catalogExists: true, onlineExists: true }),
    );
    expect(verdict.tone).toBe("found");
    expect(verdict.title).toBe("Je vo fonde aj online");
  });

  it("marks a catalog-only title", () => {
    const verdict = existenceVerdict(sample({ catalogExists: true }));
    expect(verdict.tone).toBe("partial");
    expect(verdict.title).toBe("Je vo fonde");
    expect(verdict.detail).toContain("nenašla");
  });

  it("explains catalog hit when online sources fail", () => {
    const verdict = existenceVerdict(
      sample({ catalogExists: true, onlineUnavailable: true }),
    );
    expect(verdict.tone).toBe("partial");
    expect(verdict.detail).toContain("neodpovedali");
  });

  it("marks an online-only title", () => {
    const verdict = existenceVerdict(sample({ onlineExists: true }));
    expect(verdict.tone).toBe("online");
    expect(verdict.title).toContain("online existuje");
  });

  it("marks a complete miss", () => {
    const verdict = existenceVerdict(sample({}));
    expect(verdict.tone).toBe("missing");
    expect(verdict.title).toBe("Nenašlo sa vo fonde ani online");
  });

  it("marks a miss when online lookup is unavailable", () => {
    const verdict = existenceVerdict(sample({ onlineUnavailable: true }));
    expect(verdict.tone).toBe("missing");
    expect(verdict.title).toContain("nepodarilo overiť");
  });
});

describe("lookupExistPath", () => {
  it("encodes the query", () => {
    expect(lookupExistPath(" Pán prsteňov ")).toBe(
      "/api/books/lookup/exist?q=P%C3%A1n%20prste%C5%88ov",
    );
  });

  it("encodes reserved query characters", () => {
    expect(lookupExistPath("C# & .NET")).toBe(
      "/api/books/lookup/exist?q=C%23%20%26%20.NET",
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
    expect(links[2]?.href).toBe("https://www.worldcat.org/isbn/9780261102217");
  });

  it("builds isbn-10 links including X", () => {
    const links = bookOnlineSearchLinks({ isbn: "0-306-40615-X" });
    expect(links[0]?.href).toBe("https://openlibrary.org/isbn/030640615X");
  });

  it("searches by title and author when isbn is missing", () => {
    const links = bookOnlineSearchLinks({
      title: "Hobbit",
      author: "Tolkien",
    });
    expect(links[0]?.href).toBe(
      "https://openlibrary.org/search?q=Hobbit%20Tolkien",
    );
    expect(links[1]?.href).toContain("tbm=bks");
    expect(links[2]?.href).toContain("search.worldcat.org");
  });

  it("returns no links for empty input", () => {
    expect(bookOnlineSearchLinks({})).toEqual([]);
    expect(bookOnlineSearchLinks({ isbn: "  ", title: "" })).toEqual([]);
  });

  it("only emits https catalog urls", () => {
    const links = bookOnlineSearchLinks({ title: "1984" });
    expect(links.every((link) => link.href.startsWith("https://"))).toBe(true);
  });
});
