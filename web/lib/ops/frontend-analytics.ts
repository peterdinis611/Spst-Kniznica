export type FrontendAnalyticsKind = "page_view" | "search" | "book_view";

export type FrontendAnalyticsPayload = {
  kind?: string;
  path?: string;
  query?: string;
  bookId?: string;
  referrerHost?: string;
  source?: "web" | "admin";
};

const MAX_PATH = 240;
const MAX_QUERY = 120;
const MAX_HOST = 120;
const BOOK_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function clip(value: string | undefined, max: number): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return trimmed.length <= max ? trimmed : trimmed.slice(0, max);
}

function stripMarkup(value: string): string {
  return value.replace(/[<>]/g, "").trim();
}

export function shouldSkipAnalyticsPath(path: string): boolean {
  const value = path.trim().toLowerCase();
  return (
    value.startsWith("/admin") ||
    value.startsWith("/api") ||
    value.startsWith("/_next")
  );
}

export function bookIdFromPath(path: string): string | undefined {
  const match = path.match(
    /^\/books\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i,
  );
  return match?.[1]?.toLowerCase();
}

export function sanitizeFrontendAnalyticsPayload(
  input: FrontendAnalyticsPayload,
): FrontendAnalyticsPayload | null {
  const path = clip(stripMarkup(input.path ?? ""), MAX_PATH);
  if (!path?.startsWith("/") || shouldSkipAnalyticsPath(path)) {
    return null;
  }

  const query = clip(stripMarkup(input.query ?? ""), MAX_QUERY);
  const bookIdRaw = clip(stripMarkup(input.bookId ?? ""), 36);
  const bookId =
    bookIdRaw && BOOK_ID.test(bookIdRaw)
      ? bookIdRaw.toLowerCase()
      : bookIdFromPath(path);
  const referrerHost = clip(stripMarkup(input.referrerHost ?? ""), MAX_HOST)
    ?.toLowerCase()
    .replace(/[^a-z0-9.-]/g, "");

  let kind: FrontendAnalyticsKind = "page_view";
  if (input.kind === "search" || query) kind = "search";
  else if (input.kind === "book_view" || bookId) kind = "book_view";

  return {
    kind,
    path: path.split("?")[0] ?? path,
    query,
    bookId,
    referrerHost: referrerHost || undefined,
    source: "web",
  };
}

export function referrerHostFromDocument(
  referrer = typeof document === "undefined" ? "" : document.referrer,
  currentHost = typeof window === "undefined" ? "" : window.location.host,
): string | undefined {
  if (!referrer) return undefined;
  try {
    const url = new URL(referrer);
    if (!url.host || url.host === currentHost) return undefined;
    return url.host.slice(0, MAX_HOST);
  } catch {
    return undefined;
  }
}

export function analyticsOptedOut(): boolean {
  if (typeof navigator === "undefined") return true;
  const nav = navigator as Navigator & {
    globalPrivacyControl?: boolean;
    msDoNotTrack?: string;
  };
  const dnt =
    nav.doNotTrack ??
    (typeof window === "undefined"
      ? undefined
      : (window as Window & { doNotTrack?: string }).doNotTrack) ??
    nav.msDoNotTrack;
  if (dnt === "1" || dnt === "yes") return true;
  return nav.globalPrivacyControl === true;
}
