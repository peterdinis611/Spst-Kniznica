import { isSafeHttpUrl } from "@/lib/security/safe-url";

/** Hosts allowed for stored / rendered cover images. Keep in sync with API HtmlSafety and CSP. */
export const ALLOWED_COVER_HOSTS = [
  "covers.openlibrary.org",
  "openlibrary.org",
  "upload.wikimedia.org",
] as const;

function hostAllowed(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if ((ALLOWED_COVER_HOSTS as readonly string[]).includes(host)) return true;
  return host.endsWith(".openlibrary.org");
}

/** HTTPS cover URL on a pinned host — blocks javascript:/http:/arbitrary CDNs in img sinks. */
export function isAllowedCoverUrl(value: string | null | undefined): boolean {
  const raw = value?.trim();
  if (!raw || !isSafeHttpUrl(raw, { allowHttp: false })) return false;
  try {
    return hostAllowed(new URL(raw).hostname);
  } catch {
    return false;
  }
}

/** Open Library cover URL helper (mirrors backend OpenLibraryCovers). */
export function openLibraryCoverUrl(
  isbn: string | null | undefined,
  size: "S" | "M" | "L" = "L",
): string | null {
  if (!isbn?.trim()) return null;
  const normalized = isbn.replace(/[^0-9Xx]/g, "").toUpperCase();
  if (normalized.length !== 10 && normalized.length !== 13) return null;
  return `https://covers.openlibrary.org/b/isbn/${normalized}-${size}.jpg`;
}

export function resolveBookCoverUrl(book: {
  coverUrl?: string | null;
  isbn?: string | null;
}): string | null {
  const cover = book.coverUrl?.trim();
  if (cover && isAllowedCoverUrl(cover)) return cover;
  return openLibraryCoverUrl(book.isbn);
}

/**
 * Open Library returns a 1×1 GIF when a cover is missing.
 * `default=false` turns that into a 404 so the UI can show a designed fallback.
 */
export function coverImageSrc(url: string): string {
  try {
    const parsed = new URL(url);
    if (
      parsed.hostname === "covers.openlibrary.org" &&
      !parsed.searchParams.has("default")
    ) {
      parsed.searchParams.set("default", "false");
      return parsed.toString();
    }
  } catch {
    return url;
  }
  return url;
}
