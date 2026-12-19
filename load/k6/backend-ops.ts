/**
 * Backend ops — výpožičky (date sort), audit, logy, e-maily priamo na služby.
 *
 *   TOKEN=… ./scripts/load-test.sh backend-ops
 */
import { sleep } from "k6";
import type { Options } from "k6/options";
import { TOKEN, apiThresholds, think } from "./lib/config.ts";
import {
  auditDirect,
  bookingsDirect,
  emailsDirect,
  loanPolicyDirect,
  logsDirect,
} from "./lib/backend.ts";

const hasAuth = Boolean(TOKEN) || __ENV.SPST_DEV_ADMIN === "1";

export const options: Options = {
  scenarios: {
    ops: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "15s", target: 4 },
        { duration: "45s", target: 10 },
        { duration: "15s", target: 0 },
      ],
    },
  },
  thresholds: {
    ...apiThresholds,
    "http_req_duration{name:be_bookings}": ["p(95)<900"],
    "http_req_duration{name:be_audit}": ["p(95)<900"],
    "http_req_duration{name:be_logs}": ["p(95)<900"],
    "http_req_duration{name:be_emails}": ["p(95)<700"],
  },
};

export function setup(): void {
  if (!hasAuth) {
    console.warn(
      "backend-ops: TOKEN empty — set TOKEN=… or Entra:Enabled=false + SPST_DEV_ADMIN=1",
    );
  }
}

export default function (): void {
  bookingsDirect(1, 20, "dueDate", Math.random() < 0.5 ? "asc" : "desc");
  if (Math.random() < 0.5) {
    bookingsDirect(1 + Math.floor(Math.random() * 2), 10, "createdAt", "desc");
  }
  loanPolicyDirect();
  auditDirect(1, 20);
  if (Math.random() < 0.4) {
    auditDirect(1, 20);
  }
  logsDirect(1, 20);
  emailsDirect(40);
  sleep(think(0.4, 1.0));
}
