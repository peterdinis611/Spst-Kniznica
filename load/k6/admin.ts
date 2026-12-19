/**
 * Admin / staff ops — audit, logs, roles, cache (TOKEN alebo DevAuth).
 *
 *   TOKEN=… ./scripts/load-test.sh admin
 */
import { check, sleep } from "k6";
import type { Options } from "k6/options";
import { TOKEN, apiThresholds, think } from "./lib/config.ts";
import { apiGet, expectNotAuthError } from "./lib/http.ts";
import { deskDaily, emailsStatus, ordersQueue, authMe } from "./lib/ops.ts";

export const options: Options = {
  scenarios: {
    admin_read: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "15s", target: 3 },
        { duration: "45s", target: 6 },
        { duration: "15s", target: 0 },
      ],
      exec: "adminFlow",
    },
    staff_ops: {
      executor: "constant-vus",
      vus: 2,
      duration: "1m",
      exec: "staffFlow",
      startTime: "8s",
    },
  },
  thresholds: {
    ...apiThresholds,
    "http_req_duration{name:admin_audit}": ["p(95)<900"],
    "http_req_duration{name:admin_logs}": ["p(95)<900"],
  },
};

export function setup(): void {
  if (!TOKEN && __ENV.SPST_DEV_ADMIN !== "1") {
    console.warn(
      "admin: TOKEN empty — set TOKEN=… or Entra:Enabled=false + SPST_DEV_ADMIN=1",
    );
  }
}

export function adminFlow(): void {
  authMe();
  const audit = apiGet(
    "/api/admin/audit-logs?page=1&pageSize=20",
    "admin_audit",
  );
  expectNotAuthError(audit, "audit");
  check(audit, {
    "audit 200/401/403": (r) =>
      r.status === 200 || r.status === 401 || r.status === 403,
  });

  const logs = apiGet("/api/logs?page=1&pageSize=20", "admin_logs");
  expectNotAuthError(logs, "logs");
  check(logs, {
    "logs 200/401/403": (r) =>
      r.status === 200 || r.status === 401 || r.status === 403,
  });

  const roles = apiGet("/api/roles/assignments", "admin_roles");
  check(roles, {
    "roles 200/401/403": (r) =>
      r.status === 200 || r.status === 401 || r.status === 403,
  });

  if (Math.random() < 0.4) {
    const cache = apiGet("/api/cache/status", "admin_cache_status");
    check(cache, {
      "cache 200/401/403": (r) =>
        r.status === 200 || r.status === 401 || r.status === 403,
    });
  }
  sleep(think(0.5, 1.2));
}

export function staffFlow(): void {
  deskDaily();
  emailsStatus();
  ordersQueue();
  sleep(think(1, 2));
}

export default adminFlow;
