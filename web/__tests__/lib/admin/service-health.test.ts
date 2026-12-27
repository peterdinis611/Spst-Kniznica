import { describe, expect, it } from "vitest";
import type { ServiceHealth } from "@/lib/admin/ops";
import {
  filterServices,
  formatLatency,
  formatUptime,
  isSlowService,
  serviceStatusLabel,
  serviceTone,
  sortServicesForOps,
} from "@/lib/admin/service-health";

const ok: ServiceHealth = {
  name: "BookService",
  url: "http://127.0.0.1:5203/health",
  healthy: true,
  status: "Healthy",
  latencyMs: 8,
};

const degraded: ServiceHealth = {
  name: "GatewayService",
  url: "http://127.0.0.1:5200/health",
  healthy: false,
  degraded: true,
  status: "Degraded",
  latencyMs: 6,
  readyAvailable: true,
  readyStatus: "Degraded",
  readyLatencyMs: 5010,
};

const down: ServiceHealth = {
  name: "RoleService",
  url: "http://127.0.0.1:5213/health",
  healthy: false,
  status: "Unreachable",
  latencyMs: 12,
};

describe("service health helpers", () => {
  it("ranks tone, slow ready checks and Slovak labels", () => {
    expect(serviceTone(ok)).toBe("ok");
    expect(serviceTone(degraded)).toBe("degraded");
    expect(serviceTone(down)).toBe("down");
    expect(serviceStatusLabel(degraded)).toBe("degradovaná");
    expect(isSlowService(degraded)).toBe(true);
    expect(sortServicesForOps([ok, degraded, down]).map((row) => row.name)).toEqual([
      "RoleService",
      "GatewayService",
      "BookService",
    ]);
    expect(filterServices([ok, degraded, down], "problems")).toHaveLength(2);
    expect(formatLatency(5010)).toBe("5.0 s");
    expect(formatUptime(1482)).toBe("24 min");
  });
});
