/**
 * Backend health storm — /health na všetkých službách + gateway ready.
 *
 *   ./scripts/load-test.sh backend-health
 */
import { check, sleep } from "k6";
import type { Options } from "k6/options";
import { SERVICES, apiThresholds, think } from "./lib/config.ts";
import { probeAllHealth } from "./lib/backend.ts";
import { directGet } from "./lib/http.ts";

export const options: Options = {
  scenarios: {
    storm: {
      executor: "constant-arrival-rate",
      rate: 15,
      timeUnit: "1s",
      duration: "1m",
      preAllocatedVUs: 15,
      maxVUs: 40,
      exec: "allHealth",
    },
    ready: {
      executor: "constant-vus",
      vus: 3,
      duration: "1m",
      exec: "readyProbe",
      startTime: "5s",
    },
  },
  thresholds: {
    ...apiThresholds,
    "http_req_duration{name:be_health_gateway}": ["p(95)<200"],
    "http_req_duration{name:be_health_books}": ["p(95)<200"],
    "http_req_duration{name:gw_ready}": ["p(95)<800"],
  },
};

export function allHealth(): void {
  probeAllHealth();
  sleep(think(0.05, 0.15));
}

export function readyProbe(): void {
  const res = directGet(SERVICES.gateway, "/health/ready", "gw_ready");
  check(res, {
    "gateway ready 200/503": (r) => r.status === 200 || r.status === 503,
  });
  sleep(think(0.3, 0.7));
}

export default allHealth;
