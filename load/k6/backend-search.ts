/**
 * Backend search — priamy ?search= na Book/Author/Category (bez YARP).
 *
 *   ./scripts/load-test.sh backend-search
 */
import { sleep } from "k6";
import type { Options } from "k6/options";
import { apiThresholds, think } from "./lib/config.ts";
import {
  authorsSearchDirect,
  booksCursorSearchDirect,
  booksSearchDirect,
  categoriesSearchDirect,
} from "./lib/backend.ts";

const TERMS = [
  "python",
  "elektronika",
  "matematika",
  "history",
  "program",
  "network",
  "a",
];

export const options: Options = {
  scenarios: {
    search: {
      executor: "ramping-arrival-rate",
      startRate: 5,
      timeUnit: "1s",
      preAllocatedVUs: 20,
      maxVUs: 60,
      stages: [
        { duration: "20s", target: 15 },
        { duration: "1m", target: 35 },
        { duration: "20s", target: 8 },
        { duration: "10s", target: 0 },
      ],
    },
  },
  thresholds: {
    ...apiThresholds,
    "http_req_duration{name:be_books_search}": ["p(95)<900"],
    "http_req_duration{name:be_books_cursor_search}": ["p(95)<900"],
    "http_req_duration{name:be_authors_search}": ["p(95)<800"],
  },
};

export default function (): void {
  const term = TERMS[Math.floor(Math.random() * TERMS.length)];
  const roll = Math.random();
  if (roll < 0.5) booksSearchDirect(term, 1 + Math.floor(Math.random() * 2), 20);
  else if (roll < 0.75) booksCursorSearchDirect(term, 20);
  else if (roll < 0.9) authorsSearchDirect(term);
  else categoriesSearchDirect(term);
  sleep(think(0.1, 0.35));
}
