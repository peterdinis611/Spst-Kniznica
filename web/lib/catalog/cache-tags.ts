const GUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const CATALOG_CACHE_TAGS = {
  catalog: "catalog",
  books: "books",
  authors: "authors",
  categories: "categories",
  sitemap: "sitemap",
} as const;

export function bookCacheTag(id: string): string {
  return `book-${id}`;
}

export function authorCacheTag(id: string): string {
  return `author-${id}`;
}

export function categoryCacheTag(id: string): string {
  return `category-${id}`;
}

function normalizePath(path: string): string {
  return path.replace(/^\/+/, "").split("?")[0]?.toLowerCase() ?? "";
}

function entityId(path: string, prefix: string): string | null {
  if (!path.startsWith(`${prefix}/`)) return null;
  const rest = path.slice(prefix.length + 1);
  const id = rest.split("/")[0] ?? "";
  return GUID.test(id) ? id : null;
}

function bookingMutationTouchesAvailability(path: string): boolean {
  if (path === "api/bookings") return true;
  if (path === "api/bookings/privacy/erase") return true;
  if (/^api\/bookings\/waitlist\/book\/[0-9a-f-]+\/promote$/.test(path)) {
    return true;
  }

  const match = path.match(
    /^api\/bookings\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/(checkout|return|cancel|renew))?$/,
  );
  return Boolean(match);
}

/** Tags to expire after a successful catalog or loan mutation. */
export function catalogTagsForMutation(path: string, method: string): string[] {
  const verb = method.toUpperCase();
  if (verb === "GET" || verb === "HEAD" || verb === "OPTIONS") return [];

  const normalized = normalizePath(path);
  if (
    normalized === "api/books/summaries" ||
    normalized === "api/books/lookup" ||
    normalized.startsWith("api/books/lookup/") ||
    normalized === "api/authors/enrich" ||
    normalized.startsWith("api/authors/enrich/")
  ) {
    return [];
  }

  const tags = new Set<string>();

  const touchBooks = () => {
    tags.add(CATALOG_CACHE_TAGS.catalog);
    tags.add(CATALOG_CACHE_TAGS.books);
    tags.add(CATALOG_CACHE_TAGS.sitemap);
  };

  if (normalized === "api/books" || normalized.startsWith("api/books/")) {
    touchBooks();
    const id = entityId(normalized, "api/books");
    if (id) tags.add(bookCacheTag(id));
  }

  if (normalized === "api/authors" || normalized.startsWith("api/authors/")) {
    tags.add(CATALOG_CACHE_TAGS.catalog);
    tags.add(CATALOG_CACHE_TAGS.authors);
    tags.add(CATALOG_CACHE_TAGS.books);
    tags.add(CATALOG_CACHE_TAGS.sitemap);
    const id = entityId(normalized, "api/authors");
    if (id) tags.add(authorCacheTag(id));
  }

  if (
    normalized === "api/categories" ||
    normalized.startsWith("api/categories/")
  ) {
    tags.add(CATALOG_CACHE_TAGS.catalog);
    tags.add(CATALOG_CACHE_TAGS.categories);
    tags.add(CATALOG_CACHE_TAGS.books);
    tags.add(CATALOG_CACHE_TAGS.sitemap);
    const id = entityId(normalized, "api/categories");
    if (id) tags.add(categoryCacheTag(id));
  }

  if (bookingMutationTouchesAvailability(normalized)) {
    touchBooks();
    const bookId = entityId(normalized, "api/bookings/waitlist/book");
    if (bookId) tags.add(bookCacheTag(bookId));
  }

  return [...tags];
}
