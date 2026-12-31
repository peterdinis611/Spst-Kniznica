import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { absoluteUrl } from "@/lib/site";
import { recordDiscoveryHit } from "@/lib/seo/discovery-monitor";
import { fetchSitemapCatalog } from "@/lib/seo/sitemap-data";


function entry(
  path: string,
  opts: {
    lastModified?: Date | string | null;
    changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority?: number;
  } = {},
): MetadataRoute.Sitemap[number] {
  return {
    url: absoluteUrl(path),
    lastModified: opts.lastModified
      ? new Date(opts.lastModified)
      : new Date(),
    changeFrequency: opts.changeFrequency ?? "weekly",
    priority: opts.priority ?? 0.5,
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const h = await headers();
    recordDiscoveryHit({
      kind: "sitemap.xml",
      path: "/sitemap.xml",
      userAgent: h.get("user-agent"),
      referer: h.get("referer"),
    });
  } catch {
    /* headers() unavailable outside request context */
  }

  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = [
    entry("/", { lastModified: now, changeFrequency: "weekly", priority: 1 }),
    entry("/books", {
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.95,
    }),
    entry("/authors", {
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    }),
    entry("/categories", {
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    }),
    entry("/usage-rules", {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.45,
    }),
    entry("/privacy", {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    }),
    entry("/cookies", {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.35,
    }),
    entry("/accessibility", {
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    }),
    entry("/contact", {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.45,
    }),
    entry("/en", {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    }),
    entry("/en/contact", {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.35,
    }),
    entry("/en/privacy", {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    }),
    entry("/en/cookies", {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    }),
    entry("/en/accessibility", {
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    }),
    entry("/report-issue", {
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    }),
  ];

  try {
    const { books, authors, categories } = await fetchSitemapCatalog();

    return [
      ...staticEntries,
      ...books.map((book) =>
        entry(`/books/${book.id}`, {
          lastModified: book.updatedAt,
          changeFrequency: "weekly",
          priority: 0.8,
        }),
      ),
      ...authors.map((author) =>
        entry(`/authors/${author.id}`, {
          lastModified: author.updatedAt,
          changeFrequency: "monthly",
          priority: 0.7,
        }),
      ),
      ...categories.map((category) =>
        entry(`/categories/${category.id}`, {
          lastModified: category.updatedAt,
          changeFrequency: "monthly",
          priority: 0.7,
        }),
      ),
    ];
  } catch {
    return staticEntries;
  }
}
