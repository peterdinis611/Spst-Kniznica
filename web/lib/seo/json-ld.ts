import { isAllowedCoverUrl } from "@/lib/catalog/covers";
import { libraryFaqs } from "@/lib/content/faq";
import { isSafeHttpUrl } from "@/lib/security/safe-url";
import { absoluteUrl, siteConfig } from "@/lib/site";

export type JsonLd = Record<string, unknown>;

export function libraryJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Library",
    "@id": `${absoluteUrl("/")}#library`,
    name: siteConfig.name,
    alternateName: siteConfig.shortName,
    description: siteConfig.description,
    url: absoluteUrl("/"),
    inLanguage: siteConfig.language,
    address: {
      "@type": "PostalAddress",
      addressCountry: "SK",
      addressLocality: siteConfig.city,
      streetAddress: siteConfig.addressShort,
      postalCode: "085 42",
    },
    telephone: siteConfig.phone,
    email: siteConfig.email,
    sameAs: [siteConfig.schoolUrl],
    logo: absoluteUrl("/icon"),
    image: absoluteUrl("/opengraph-image"),
    areaServed: {
      "@type": "City",
      name: siteConfig.city,
    },
    parentOrganization: {
      "@type": "School",
      name: "Stredná priemyselná škola technická",
      url: siteConfig.schoolUrl,
      address: siteConfig.address,
      taxID: siteConfig.ico,
    },
    isAccessibleForFree: true,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl("/books")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function websiteJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${absoluteUrl("/")}#website`,
    name: siteConfig.name,
    alternateName: siteConfig.shortName,
    description: siteConfig.description,
    url: absoluteUrl("/"),
    inLanguage: siteConfig.language,
    publisher: { "@id": `${absoluteUrl("/")}#library` },
    image: absoluteUrl("/opengraph-image"),
    potentialAction: {
      "@type": "SearchAction",
      target: `${absoluteUrl("/books")}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(
  items: Array<{ name: string; path?: string }>,
): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      ...(item.path
        ? { item: absoluteUrl(item.path) }
        : {}),
    })),
  };
}

const BOOK_FORMAT_SCHEMA: Record<string, string> = {
  Brožovaná: "https://schema.org/Paperback",
  Viazaná: "https://schema.org/Hardcover",
  "E-kniha": "https://schema.org/EBook",
  Iné: "https://schema.org/Book",
};

export function bookJsonLd(book: {
  id: string;
  title: string;
  author: string;
  authorId?: string | null;
  subtitle?: string | null;
  description?: string | null;
  isbn?: string | null;
  publishedYear?: number | null;
  language?: string | null;
  coverUrl?: string | null;
  publisher?: string | null;
  pageCount?: number | null;
  genre?: string | null;
  formatLabel?: string | null;
}): JsonLd {
  const format = book.formatLabel
    ? BOOK_FORMAT_SCHEMA[book.formatLabel]
    : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "Book",
    "@id": absoluteUrl(`/books/${book.id}`),
    name: book.title,
    ...(book.subtitle?.trim() ? { alternativeHeadline: book.subtitle.trim() } : {}),
    url: absoluteUrl(`/books/${book.id}`),
    description:
      book.description?.trim() ||
      `${book.title} od ${book.author} vo fonde ${siteConfig.name}.`,
    inLanguage: book.language || siteConfig.language,
    author: {
      "@type": "Person",
      name: book.author,
      ...(book.authorId
        ? { url: absoluteUrl(`/authors/${book.authorId}`) }
        : {}),
    },
    ...(book.isbn ? { isbn: book.isbn } : {}),
    ...(book.publishedYear
      ? { datePublished: String(book.publishedYear) }
      : {}),
    ...(book.publisher?.trim()
      ? {
          publisher: {
            "@type": "Organization",
            name: book.publisher.trim(),
          },
        }
      : {}),
    ...(book.pageCount && book.pageCount > 0
      ? { numberOfPages: book.pageCount }
      : {}),
    ...(book.genre?.trim() ? { genre: book.genre.trim() } : {}),
    ...(format ? { bookFormat: format } : {}),
    ...(book.coverUrl && isAllowedCoverUrl(book.coverUrl)
      ? { image: book.coverUrl }
      : { image: absoluteUrl(`/books/${book.id}/opengraph-image`) }),
    isPartOf: { "@id": `${absoluteUrl("/")}#library` },
    ...(book.publisher?.trim()
      ? {}
      : { publisher: { "@id": `${absoluteUrl("/")}#library` } }),
  };
}

export function personJsonLd(author: {
  id: string;
  name: string;
  bio?: string;
  nationality?: string;
  birthYear?: number | null;
  sameAs?: string[];
}): JsonLd {
  const sameAs = (author.sameAs ?? []).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": absoluteUrl(`/authors/${author.id}`),
    name: author.name,
    url: absoluteUrl(`/authors/${author.id}`),
    description: author.bio,
    ...(author.nationality && author.nationality !== "—"
      ? { nationality: author.nationality }
      : {}),
    ...(author.birthYear
      ? { birthDate: String(author.birthYear) }
      : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    affiliation: { "@id": `${absoluteUrl("/")}#library` },
    inLanguage: siteConfig.language,
  };
}

export function authorSameAsLinks(author: {
  profileUrl?: string | null;
  wikidataId?: string | null;
  viafId?: string | null;
}): string[] {
  const links: string[] = [];
  if (author.profileUrl?.trim() && isSafeHttpUrl(author.profileUrl)) {
    links.push(author.profileUrl.trim());
  }
  if (author.wikidataId?.trim()) {
    links.push(`https://www.wikidata.org/wiki/${author.wikidataId.trim()}`);
  }
  if (author.viafId?.trim()) {
    links.push(`https://viaf.org/viaf/${author.viafId.trim()}/`);
  }
  return Array.from(new Set(links));
}

export function collectionJsonLd(category: {
  id: string;
  name: string;
  description?: string;
  bookCount?: number;
}): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": absoluteUrl(`/categories/${category.id}`),
    name: category.name,
    description: category.description,
    url: absoluteUrl(`/categories/${category.id}`),
    inLanguage: siteConfig.language,
    isPartOf: { "@id": `${absoluteUrl("/")}#library` },
    ...(typeof category.bookCount === "number"
      ? {
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: category.bookCount,
          },
        }
      : {}),
  };
}

export function listCollectionJsonLd(input: {
  path: string;
  name: string;
  description: string;
  numberOfItems?: number;
  /** Sample rows for crawlers (positions 1…n); total size stays in numberOfItems. */
  listItems?: Array<{ name: string; path: string }>;
}): JsonLd {
  const listItems = input.listItems?.filter((item) => item.name.trim()) ?? [];
  const hasList =
    typeof input.numberOfItems === "number" || listItems.length > 0;

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": absoluteUrl(input.path),
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    inLanguage: siteConfig.language,
    isPartOf: { "@id": `${absoluteUrl("/")}#library` },
    ...(hasList
      ? {
          mainEntity: {
            "@type": "ItemList",
            ...(typeof input.numberOfItems === "number"
              ? { numberOfItems: input.numberOfItems }
              : {}),
            ...(listItems.length > 0
              ? {
                  itemListElement: listItems.map((item, index) => ({
                    "@type": "ListItem",
                    position: index + 1,
                    name: item.name,
                    url: absoluteUrl(item.path),
                  })),
                }
              : {}),
          },
        }
      : {}),
  };
}

export function faqJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${absoluteUrl("/")}#faq`,
    url: absoluteUrl("/#faq"),
    inLanguage: siteConfig.language,
    mainEntity: libraryFaqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
}
