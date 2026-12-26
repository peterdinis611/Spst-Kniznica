/**
 * Public SEO routes on Next (no gateway required).
 *
 *   ./scripts/load-test.sh seo
 */
import http from "k6/http";
import { check, sleep } from "k6";
import type { Options } from "k6/options";
import { WEB_URL, webThresholds, think } from "./lib/config.ts";

export const options: Options = {
  scenarios: {
    seo: {
      executor: "constant-vus",
      vus: 4,
      duration: "1m",
    },
  },
  thresholds: webThresholds,
};

type SeoPath = {
  path: string;
  name: string;
  expect: "xml" | "text" | "gone" | "auth";
};

const PATHS: SeoPath[] = [
  { path: "/sitemap.xml", name: "seo_sitemap", expect: "xml" },
  { path: "/robots.txt", name: "seo_robots", expect: "text" },
  { path: "/llms.txt", name: "seo_llms", expect: "gone" },
  { path: "/llms-full.txt", name: "seo_llms_full", expect: "gone" },
  { path: "/overview.md", name: "seo_overview", expect: "gone" },
  { path: "/api/seo-discovery", name: "seo_discovery", expect: "auth" },
];

export default function (): void {
  const pick = PATHS[Math.floor(Math.random() * PATHS.length)];
  const res = http.get(`${WEB_URL}${pick.path}`, {
    tags: { name: pick.name },
    responseCallback: http.expectedStatuses(200, 401, 403, 410),
  });

  if (pick.expect === "auth") {
    check(res, {
      "seo-discovery rejects anon": (r) =>
        r.status === 401 || r.status === 403,
    });
  } else if (pick.expect === "gone") {
    check(res, {
      "retired AI ingest is 410": (r) => r.status === 410,
    });
  } else {
    check(res, {
      "seo 200": (r) => r.status === 200,
      "seo has body": (r) => String(r.body || "").length > 20,
    });
  }
  sleep(think(0.4, 1));
}
