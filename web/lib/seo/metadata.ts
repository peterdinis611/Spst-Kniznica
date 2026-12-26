import type { Metadata } from "next";
import { isAllowedCoverUrl } from "@/lib/catalog/covers";
import type { HttpStatusCode } from "@/lib/routing/http-status";
import {
  HTTP_STATUS_COPY,
} from "@/lib/routing/http-status";
import { absoluteUrl, siteConfig } from "@/lib/site";

type OgImage = {
  url: string;
  alt: string;
  width?: number;
  height?: number;
};

type PageMetaInput = {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  type?: "website" | "article" | "profile";
  noIndex?: boolean;
  /** LLM-friendly markdown alternate (e.g. `/books/id.md`). */
  markdownPath?: string;
  image?: OgImage | null;
};

function resolveOgImage(image: OgImage): OgImage {
  return {
    url: image.url.startsWith("http") ? image.url : absoluteUrl(image.url),
    alt: image.alt,
    width: image.width ?? 1200,
    height: image.height ?? 630,
  };
}

export function buildPageMetadata({
  title,
  description,
  path,
  keywords = [],
  type = "website",
  noIndex = false,
  markdownPath,
  image,
}: PageMetaInput): Metadata {
  const url = absoluteUrl(path);
  const mergedKeywords = Array.from(
    new Set([...siteConfig.keywords, ...keywords]),
  );
  const md =
    markdownPath ??
    (path.match(/^\/(books|authors|categories)\/[^/]+$/)
      ? `${path}.md`
      : undefined);
  const ogImage = image ? resolveOgImage(image) : null;

  return {
    title,
    description,
    keywords: mergedKeywords,
    applicationName: siteConfig.name,
    authors: [{ name: siteConfig.name, url: siteConfig.schoolUrl }],
    creator: siteConfig.name,
    publisher: siteConfig.name,
    category: "education",
    classification: "Školský katalóg kníh",
    alternates: {
      canonical: path,
      languages: { sk: path },
      ...(md
        ? {
            types: {
              "text/markdown": absoluteUrl(md),
            },
          }
        : {}),
    },
    openGraph: {
      type,
      locale: siteConfig.locale,
      url,
      siteName: siteConfig.name,
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(ogImage ? { images: [ogImage.url] } : {}),
    },
    ...(noIndex
      ? {
          robots: {
            index: false,
            follow: false,
            nocache: true,
            googleBot: { index: false, follow: false, noimageindex: true },
          },
        }
      : {
          robots: {
            index: true,
            follow: true,
            googleBot: {
              index: true,
              follow: true,
              "max-image-preview": "large",
              "max-snippet": -1,
              "max-video-preview": -1,
            },
          },
        }),
  };
}

export function buildBookMetadata(input: {
  title: string;
  description: string;
  path: string;
  authors?: string[];
  isbn?: string | null;
  releaseDate?: string | null;
  keywords?: string[];
  publisher?: string | null;
  language?: string | null;
  tags?: string[];
  coverUrl?: string | null;
  subtitle?: string | null;
  pageCount?: number | null;
  formatLabel?: string | null;
}): Metadata {
  const generated: OgImage = {
    url: `${input.path}/opengraph-image`,
    alt: `${input.title} · ${siteConfig.name}`,
    width: 1200,
    height: 630,
  };
  const cover =
    input.coverUrl && isAllowedCoverUrl(input.coverUrl)
      ? {
          url: input.coverUrl,
          alt: `Obálka: ${input.title}`,
        }
      : null;
  const images = cover
    ? [resolveOgImage(generated), resolveOgImage(cover)]
    : [resolveOgImage(generated)];

  const base = buildPageMetadata({
    title: input.title,
    description: input.description,
    path: input.path,
    keywords: [
      ...(input.keywords ?? []),
      input.subtitle ?? "",
      input.publisher ?? "",
      input.language ?? "",
      input.formatLabel ?? "",
      input.pageCount ? `${input.pageCount} strán` : "",
    ].filter(Boolean),
    markdownPath: `${input.path}.md`,
  });

  const tags = (input.tags ?? []).filter(Boolean);

  return {
    ...base,
    openGraph: {
      type: "book",
      locale: siteConfig.locale,
      url: absoluteUrl(input.path),
      siteName: siteConfig.name,
      title: input.title,
      description: input.description,
      images,
      ...(input.authors?.length ? { authors: input.authors } : {}),
      ...(input.isbn ? { isbn: input.isbn } : {}),
      ...(input.releaseDate ? { releaseDate: input.releaseDate } : {}),
      ...(tags.length > 0 ? { tags } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: images.map((image) => image.url),
    },
    other: {
      ...(input.isbn ? { "book:isbn": input.isbn } : {}),
      ...(input.authors?.[0] ? { "book:author": input.authors[0] } : {}),
      ...(input.releaseDate ? { "book:release_date": input.releaseDate } : {}),
      ...(input.publisher ? { "book:publisher": input.publisher } : {}),
      ...(input.language ? { "book:language": input.language } : {}),
      ...(input.formatLabel ? { "book:format": input.formatLabel } : {}),
      ...(input.pageCount ? { "book:page_count": String(input.pageCount) } : {}),
    },
  };
}

export function buildNotFoundMetadata(
  title = "Kniha nenájdená",
  description = "Tento záznam v katalógu SPST Knižnice nie je.",
): Metadata {
  return buildPageMetadata({
    title,
    description,
    path: "/404",
    noIndex: true,
  });
}

export function buildStatusMetadata(code: HttpStatusCode): Metadata {
  const copy = HTTP_STATUS_COPY[code];
  return buildPageMetadata({
    title: `${copy.code} · ${copy.title}`,
    description: copy.description,
    path: `/${code}`,
    noIndex: true,
    keywords: [String(code), copy.title],
  });
}
