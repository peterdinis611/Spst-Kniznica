/**
 * Partial-stack CI smoke — Book + Booking + Gateway only.
 *
 *   PROFILE=smoke k6 run load/k6/stack-smoke.ts
 */
import { check, sleep } from "k6";
import type { Options } from "k6/options";
import { apiThresholds, think } from "./lib/config.ts";
import {
  getHealth,
  getReady,
  getBooksPage,
  searchBooks,
  getBookDetail,
  firstId,
  safeJson,
} from "./lib/catalog.ts";
import { listBookings, loanPolicy } from "./lib/ops.ts";

export const options: Options = {
  vus: 2,
  duration: "20s",
  thresholds: apiThresholds,
};

export default function (): void {
  getHealth();
  getReady();
  const books = getBooksPage(1, 10);
  check(books, {
    "seeded catalog": (r) => r.status === 200 && Boolean(firstId(safeJson(r))),
  });
  const id = firstId(safeJson(books));
  if (id) getBookDetail(id);
  searchBooks("1984", 1, 10);
  listBookings(1, 10);
  loanPolicy();
  sleep(think(0.3, 0.8));
}
