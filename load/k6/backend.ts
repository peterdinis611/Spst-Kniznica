/**
 * Backend — priamy load na mikroslužby (loopback), bez YARP gateway.
 *
 *   ./scripts/load-test.sh backend
 */
import { sleep } from "k6";
import type { Options } from "k6/options";
import { TOKEN, apiThresholds, think } from "./lib/config.ts";
import {
  authConfigDirect,
  bookingsDirect,
  browseBackendCatalog,
  probeAllHealth,
  isbnLookupDirect,
} from "./lib/backend.ts";

const hasAuth = Boolean(TOKEN) || __ENV.SPST_DEV_ADMIN === "1";

export const options: Options = {
  scenarios: {
    catalog: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "20s", target: 8 },
        { duration: "1m", target: 20 },
        { duration: "20s", target: 0 },
      ],
      exec: "catalogFlow",
    },
    health: {
      executor: "constant-vus",
      vus: 2,
      duration: "1m40s",
      exec: "healthFlow",
    },
    extras: {
      executor: "constant-vus",
      vus: 2,
      duration: "1m",
      exec: "extrasFlow",
      startTime: "10s",
    },
  },
  thresholds: {
    ...apiThresholds,
    "http_req_duration{name:be_books_page}": ["p(95)<600"],
    "http_req_duration{name:be_books_summaries}": ["p(95)<400"],
    "http_req_duration{name:be_health_books}": ["p(95)<150"],
    "http_req_duration{name:be_authors_page}": ["p(95)<600"],
  },
};

export function catalogFlow(): void {
  browseBackendCatalog();
  sleep(think(0.25, 0.8));
}

export function healthFlow(): void {
  probeAllHealth();
  sleep(think(0.4, 0.9));
}

export function extrasFlow(): void {
  authConfigDirect();
  if (Math.random() < 0.4) isbnLookupDirect("9780134685991");
  if (hasAuth) bookingsDirect(1, 10);
  sleep(think(0.5, 1.1));
}

export default catalogFlow;
