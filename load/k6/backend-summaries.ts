/**
 * Backend summaries — POST /api/books/summaries priamo na BookService.
 *
 *   ./scripts/load-test.sh backend-summaries
 */
import { sleep } from "k6";
import type { Options } from "k6/options";
import { apiThresholds, think, safeJson, itemsOf } from "./lib/config.ts";
import { bookSummariesDirect, booksDirect } from "./lib/backend.ts";

export const options: Options = {
  scenarios: {
    summaries: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "15s", target: 8 },
        { duration: "45s", target: 24 },
        { duration: "30s", target: 24 },
        { duration: "15s", target: 0 },
      ],
    },
  },
  thresholds: {
    ...apiThresholds,
    "http_req_duration{name:be_books_summaries}": ["p(95)<400"],
    "http_req_duration{name:be_books_page}": ["p(95)<600"],
  },
};

export function setup(): string[] {
  const page = booksDirect(1, 40);
  return itemsOf(safeJson(page))
    .map((i) => i.id || i.Id)
    .filter((x): x is string => Boolean(x));
}

export default function (ids: string[]): void {
  if (ids.length === 0) {
    booksDirect(1, 20);
  } else {
    const take = Math.min(ids.length, 8 + Math.floor(Math.random() * 20));
    bookSummariesDirect(ids.slice(0, take));
  }
  sleep(think(0.15, 0.45));
}
