import { describe, expect, it } from "vitest";
import {
  buildBookMetadata,
  buildPageMetadata,
  buildStatusMetadata,
} from "@/lib/seo/metadata";

describe("buildPageMetadata", () => {
  it("includes canonical, locale alternates and OG fields", () => {
    const meta = buildPageMetadata({
      title: "Katalóg kníh",
      description: "Školský fond.",
      path: "/books",
      keywords: ["katalóg"],
    });

    expect(meta.alternates?.canonical).toBe("/books");
    expect(meta.alternates?.languages).toEqual({ sk: "/books" });
    expect(meta.keywords).toContain("Bardejov");
    expect(meta.keywords).toContain("katalóg");
    expect(meta.openGraph).toMatchObject({
      type: "website",
      locale: "sk_SK",
      title: "Katalóg kníh",
      images: expect.arrayContaining([
        expect.objectContaining({ url: expect.stringMatching(/opengraph-image/) }),
      ]),
    });
    expect(meta.robots).toMatchObject({ index: true, follow: true });
  });

  it("links sk and en legal alternates when provided", () => {
    const meta = buildPageMetadata({
      title: "Prístupnosť",
      description: "WCAG.",
      path: "/accessibility",
      alternateLanguages: { sk: "/accessibility", en: "/en/accessibility" },
    });
    expect(meta.alternates?.languages).toEqual({
      sk: "/accessibility",
      en: "/en/accessibility",
    });
  });

  it("does not advertise markdown alternates for catalog records", () => {
    const meta = buildPageMetadata({
      title: "1984",
      description: "Dystópia.",
      path: "/books/book-1",
    });

    expect(meta.alternates?.types?.["text/markdown"]).toBeUndefined();
  });

  it("marks private pages noindex", () => {
    const meta = buildPageMetadata({
      title: "Moja knižnica",
      description: "Výpožičky.",
      path: "/library",
      noIndex: true,
    });

    expect(meta.robots).toMatchObject({
      index: false,
      follow: false,
      nocache: true,
    });
  });
});

describe("buildBookMetadata", () => {
  it("adds bibliographic Open Graph book fields", () => {
    const meta = buildBookMetadata({
      title: "1984",
      description: "Dystópia.",
      path: "/books/book-1",
      authors: ["George Orwell"],
      isbn: "9780451524935",
      releaseDate: "1949",
      publisher: "Secker",
      language: "sk",
      tags: ["Sci-fi"],
      formatLabel: "Viazaná",
      pageCount: 328,
    });

    expect(meta.openGraph).toMatchObject({
      type: "book",
      authors: ["George Orwell"],
      isbn: "9780451524935",
      releaseDate: "1949",
      tags: ["Sci-fi"],
    });
    expect(meta.other).toMatchObject({
      "book:isbn": "9780451524935",
      "book:author": "George Orwell",
      "book:publisher": "Secker",
      "book:page_count": "328",
    });
    expect(meta.twitter?.images).toEqual(
      expect.arrayContaining([expect.stringMatching(/\/books\/book-1\/opengraph-image/)]),
    );
  });
});

describe("buildStatusMetadata", () => {
  it("uses Slovak status copy and noindex", () => {
    const meta = buildStatusMetadata(429);
    expect(meta.title).toBe("429 · Spomaľ na chvíľu");
    expect(meta.alternates?.canonical).toBe("/429");
    expect(meta.robots).toMatchObject({ index: false, follow: false });
  });
});
