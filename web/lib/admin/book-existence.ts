import { isSafeHttpUrl } from "@/lib/security/safe-url";

export type CatalogBookHit = {
  id: string;
  title: string;
  author: string;
  isbn?: string | null;
  publishedYear?: number | null;
  totalCopies: number;
  availableCopies: number;
};

export type OnlineBookHit = {
  isbn?: string | null;
  title?: string | null;
  authors?: string | null;
  publisher?: string | null;
  publishedYear?: number | null;
  coverUrl?: string | null;
  source?: string;
  sourceUrl?: string | null;
};

export type OnlineSearchLink = {
  label: string;
  url: string;
};

export type BookExistenceLookupResult = {
  query: string;
  isbn?: string | null;
  catalogExists: boolean;
  catalogTotal: number;
  catalogMatches: CatalogBookHit[];
  onlineExists: boolean;
  onlineUnavailable: boolean;
  onlineMatches: OnlineBookHit[];
  onlineLinks: OnlineSearchLink[];
};

export type ExistenceVerdict = {
  tone: "found" | "online" | "missing" | "partial";
  title: string;
  detail: string;
};

export function existenceVerdict(
  result: BookExistenceLookupResult,
): ExistenceVerdict {
  if (result.catalogExists && result.onlineExists) {
    return {
      tone: "found",
      title: "Je vo fonde aj online",
      detail:
        "Titul sedí v školskom katalógu a bibliografický záznam sa dá overiť na internete.",
    };
  }
  if (result.catalogExists) {
    return {
      tone: "partial",
      title: "Je vo fonde",
      detail: result.onlineUnavailable
        ? "V katalógu je, online zdroje teraz neodpovedali. Skús odkazy nižšie."
        : "V katalógu je. Online bibliografia tento dopyt nenašla — over cez odkazy.",
    };
  }
  if (result.onlineExists) {
    return {
      tone: "online",
      title: "Nie je vo fonde, online existuje",
      detail:
        "V školskej knižnici chýba, ale záznam sa našiel online. Môžeš ho zaradiť do katalógu.",
    };
  }
  return {
    tone: "missing",
    title: result.onlineUnavailable
      ? "Vo fonde nie je, online sa nepodarilo overiť"
      : "Nenašlo sa vo fonde ani online",
    detail: result.onlineUnavailable
      ? "Katalóg nič nenašiel a online služby sú nedostupné. Skús odkazy ručne."
      : "Ani školský katalóg, ani Open Library tento dopyt nepoznajú. Skús iný názov alebo ISBN.",
  };
}

export function lookupExistPath(query: string): string {
  return `/api/books/lookup/exist?q=${encodeURIComponent(query.trim())}`;
}

function encodeQuery(parts: Array<string | null | undefined>): string {
  return parts
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(" ");
}

export function bookOnlineSearchLinks(input: {
  isbn?: string | null;
  title?: string | null;
  author?: string | null;
}): { label: string; href: string }[] {
  const isbn = input.isbn?.replace(/[^0-9Xx]/g, "") ?? "";
  const query = encodeQuery([input.title, input.author, isbn || input.isbn]);
  if (!query && isbn.length !== 10 && isbn.length !== 13) return [];

  const q = encodeURIComponent(query || isbn);
  const links = [
    {
      label: "Open Library",
      href:
        isbn.length === 10 || isbn.length === 13
          ? `https://openlibrary.org/isbn/${isbn}`
          : `https://openlibrary.org/search?q=${q}`,
    },
    {
      label: "Google Books",
      href: `https://www.google.com/search?tbm=bks&q=${q}`,
    },
    {
      label: "WorldCat",
      href:
        isbn.length === 10 || isbn.length === 13
          ? `https://www.worldcat.org/isbn/${isbn}`
          : `https://search.worldcat.org/search?q=${q}`,
    },
  ];

  return links.filter((link) => isSafeHttpUrl(link.href));
}
