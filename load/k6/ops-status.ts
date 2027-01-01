/**
 * Load on Next `/api/ops/stack-status` — simulates many browsers polling the outage banner.
 *
 *   ./scripts/load-test.sh ops-status
 */
import { sleep } from "k6";
import type { Options } from "k6/options";
import { WEB_URL, webThresholds, think } from "./lib/config.ts";
import { getStackStatus } from "./lib/web-public.ts";

export const options: Options = {
  scenarios: {
    banner_poll: {
      executor: "constant-arrival-rate",
      // ~8 s client interval × modest concurrent readers
      rate: 12,
      timeUnit: "1s",
      duration: "45s",
      preAllocatedVUs: 8,
      maxVUs: 40,
      exec: "pollStackStatus",
    },
  },
  thresholds: {
    ...webThresholds,
    "http_req_duration{name:web_stack_status}": ["p(95)<900"],
    checks: ["rate>0.99"],
  },
};

export function setup(): void {
  const res = getStackStatus();
  if (res.status !== 200) {
    throw new Error(
      `${WEB_URL}/api/ops/stack-status returned ${res.status}. Start ./scripts/start-all.sh --detach`,
    );
  }
}

export function pollStackStatus(): void {
  getStackStatus();
  sleep(think(0.05, 0.2));
}

export default pollStackStatus;