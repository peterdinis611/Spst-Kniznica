/**
 * Backend stress — arrival-rate priamo na Book/Author/Category (bez gateway).
 *
 *   PROFILE=stress ./scripts/load-test.sh backend-stress
 */
import { sleep } from "k6";
import type { Options } from "k6/options";
import { stressThresholds, think } from "./lib/config.ts";
import { browseBackendCatalog, probeAllHealth } from "./lib/backend.ts";

export const options: Options = {
  scenarios: {
    catalog: {
      executor: "ramping-arrival-rate",
      startRate: 8,
      timeUnit: "1s",
      preAllocatedVUs: 40,
      maxVUs: 180,
      stages: [
        { duration: "20s", target: 30 },
        { duration: "40s", target: 80 },
        { duration: "40s", target: 120 },
        { duration: "20s", target: 40 },
        { duration: "20s", target: 0 },
      ],
      exec: "catalogStress",
    },
    health: {
      executor: "constant-arrival-rate",
      rate: 10,
      timeUnit: "1s",
      duration: "2m20s",
      preAllocatedVUs: 8,
      maxVUs: 20,
      exec: "healthStress",
    },
  },
  thresholds: {
    ...stressThresholds,
    "http_req_duration{name:be_books_page}": ["p(95)<1200"],
    "http_req_duration{name:be_health_books}": ["p(95)<300"],
  },
};

export function catalogStress(): void {
  browseBackendCatalog();
  sleep(think(0.02, 0.08));
}

export function healthStress(): void {
  probeAllHealth();
}

export default catalogStress;
