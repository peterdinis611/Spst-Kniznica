import { describe, expect, it } from "vitest";
import {
  bookJsonLd,
  faqJsonLd,
  libraryJsonLd,
  listCollectionJsonLd,
  personJsonLd,
} from "@/lib/seo/json-ld";

describe("libraryJsonLd", () => {
  it("includes school parent, logo and area served", () => {
    const data = libraryJsonLd();
    expect(data["@type"]).toBe("Library");
    expect(data.logo).toMatch(/\/icon$/);
    expect(data.areaServed).toMatchObject({ "@type": "City", name: "Bardejov" });
    expect(data.parentOrganization).toMatchObject({
      "@type": "School",
      url: "https://www.spsbj.sk",
    });
  });
});

describe("bookJsonLd", () => {
  it("includes publisher, pages, genre and format", () => {
    const data = bookJsonLd({
      id: "book-1",
      title: "1984",
      author: "George Orwell",
      authorId: "author-1",
      subtitle: "Román",
      publisher: "Secker",
      pageCount: 328,
      genre: "Sci-fi",
      formatLabel: "Viazaná",
      isbn: "9780451524935",
      publishedYear: 1949,
      language: "sk",
    });

    expect(data.alternativeHeadline).toBe("Román");
    expect(data.numberOfPages).toBe(328);
    expect(data.genre).toBe("Sci-fi");
    expect(data.bookFormat).toBe("https://schema.org/Hardcover");
    expect(data.publisher).toMatchObject({
      "@type": "Organization",
      name: "Secker",
    });
    expect(data.author).toMatchObject({
      name: "George Orwell",
    });
    expect(String((data.author as { url?: string }).url)).toMatch(
      /\/authors\/author-1$/,
    );
  });
});

describe("personJsonLd", () => {
  it("affiliates the author with the library", () => {
    const data = personJsonLd({
      id: "author-1",
      name: "George Orwell",
      nationality: "GB",
      birthYear: 1903,
    });
    expect(data.birthDate).toBe("1903");
    expect(data.affiliation).toBeTruthy();
  });
});

describe("listCollectionJsonLd", () => {
  it("exposes ItemList size", () => {
    const data = listCollectionJsonLd({
      path: "/books",
      name: "Katalóg kníh",
      description: "Fond.",
      numberOfItems: 42,
    });
    expect(data["@type"]).toBe("CollectionPage");
    expect(data.mainEntity).toMatchObject({
      "@type": "ItemList",
      numberOfItems: 42,
    });
  });

  it("adds sample list elements for crawlers", () => {
    const data = listCollectionJsonLd({
      path: "/books",
      name: "Knižný fond",
      description: "Fond.",
      numberOfItems: 100,
      listItems: [{ name: "1984", path: "/books/b1" }],
    });
    const main = data.mainEntity as {
      itemListElement: Array<{ position: number; url: string }>;
    };
    expect(main.itemListElement[0]).toMatchObject({
      position: 1,
      url: expect.stringMatching(/\/books\/b1$/),
    });
  });
});

describe("faqJsonLd", () => {
  it("maps landing FAQ to Question entities", () => {
    const data = faqJsonLd();
    expect(data["@type"]).toBe("FAQPage");
    const questions = data.mainEntity as Array<{ name: string }>;
    expect(questions[0]?.name).toMatch(/účet na prehliadanie/i);
  });
});
