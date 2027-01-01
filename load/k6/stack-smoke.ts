/**
 * CI catalog stack smoke — Author + Category + Book + Booking + Auth + Gateway.
 *
 *   ./scripts/load-test.sh stack-smoke
 *   PROFILE=smoke k6 run load/k6/stack-smoke.ts
 */
import { check, sleep } from "k6";
import type { Options } from "k6/options";
import { apiThresholds, think } from "./lib/config.ts";
import {
  getHealth,
  getReady,
  getAuthConfig,
  getBooksPage,
  getBooksCursor,
  searchBooks,
  getBookDetail,
  getAuthorsPage,
  getCategoriesPage,
  firstId,
  safeJson,
} from "./lib/catalog.ts";
import { listBookings, loanPolicy } from "./lib/ops.ts";

export const options: Options = {
  vus: 2,
  duration: "20s",
  thresholds: {
    ...apiThresholds,
    // /health/ready probes every downstream (2s timeout). CI stack omits some ops services.
    http_req_duration: ["p(95)<2500", "p(99)<5000"],
  },
};

export function setup(): void {
  getHealth();
  getReady();
}

export default function (): void {
  getHealth();
  getAuthConfig();
  const books = getBooksPage(1, 10);
  check(books, {
    "seeded catalog": (r) => r.status === 200 && Boolean(firstId(safeJson(r))),
  });
  const id = firstId(safeJson(books));
  if (id) getBookDetail(id);
  getBooksCursor(10);
  searchBooks("1984", 1, 10);
  getAuthorsPage(1, 10);
  getCategoriesPage(1, 10);
  listBookings(1, 10);
  loanPolicy();
  sleep(think(0.3, 0.8));
}
