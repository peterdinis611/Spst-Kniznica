/**
 * Porovnanie gateway vs priamy Book/Author/Category hop.
 *
 *   ./scripts/load-test.sh backend-compare
 */
import { check, sleep } from "k6";
import type { Options } from "k6/options";
import { apiThresholds, think } from "./lib/config.ts";
import { apiGet } from "./lib/http.ts";
import { authorsDirect, booksDirect, categoriesDirect } from "./lib/backend.ts";

export const options: Options = {
  scenarios: {
    compare: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "15s", target: 6 },
        { duration: "45s", target: 12 },
        { duration: "15s", target: 0 },
      ],
    },
  },
  thresholds: {
    ...apiThresholds,
    "http_req_duration{name:gw_books_page}": ["p(95)<800"],
    "http_req_duration{name:be_books_page}": ["p(95)<600"],
    "http_req_duration{name:gw_authors_page}": ["p(95)<800"],
    "http_req_duration{name:be_authors_page}": ["p(95)<600"],
  },
};

export default function (): void {
  const roll = Math.random();
  if (roll < 0.5) {
    const gw = apiGet("/api/books?page=1&pageSize=20", "gw_books_page");
    check(gw, { "gw books 200": (r) => r.status === 200 });
    booksDirect(1, 20);
  } else if (roll < 0.8) {
    const gw = apiGet("/api/authors?page=1&pageSize=20", "gw_authors_page");
    check(gw, { "gw authors 200": (r) => r.status === 200 });
    authorsDirect(1, 20);
  } else {
    const gw = apiGet("/api/categories?page=1&pageSize=20", "gw_categories_page");
    check(gw, { "gw categories 200": (r) => r.status === 200 });
    categoriesDirect(1, 20);
  }
  sleep(think(0.2, 0.6));
}
