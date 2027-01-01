import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { AI_CRAWLER_ROBOTS_AGENTS } from "@/lib/security/ai-crawlers";
import { absoluteUrl } from "@/lib/site";
import { recordDiscoveryHit } from "@/lib/seo/discovery-monitor";

const PRIVATE_PATHS = [
  "/admin",
  "/admin/",
  "/login",
  "/library",
  "/desk",
  "/bookings",
  "/api/",
  "/_md/",
  "/retired-md/",
  "/llms.txt",
  "/llms-full.txt",
  "/overview.md",
  "/*.md",
  "/400",
  "/401",
  "/403",
  "/404",
  "/409",
  "/410",
  "/413",
  "/429",
  "/500",
  "/502",
  "/503",
  "/504",
] as const;

export default async function robots(): Promise<MetadataRoute.Robots> {
  try {
    const h = await headers();
    recordDiscoveryHit({
      kind: "robots.txt",
      path: "/robots.txt",
      userAgent: h.get("user-agent"),
      referer: h.get("referer"),
    });
  } catch {
    /* headers() unavailable outside request context */
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/books",
          "/authors",
          "/categories",
          "/usage-rules",
          "/privacy",
          "/cookies",
          "/accessibility",
          "/contact",
          "/en",
          "/sitemap.xml",
        ],
        disallow: [...PRIVATE_PATHS],
      },
      ...AI_CRAWLER_ROBOTS_AGENTS.map((userAgent) => ({
        userAgent,
        disallow: ["/"],
      })),
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: absoluteUrl("/").replace(/\/$/, ""),
  };
}
