import { describe, expect, it } from "vitest";
import {
  BFF_ALLOWED_PREFIXES,
  isBffAllowedPath,
  isBffStaffOnlyPath,
} from "@/lib/api/bff-allowlist";

describe("isBffAllowedPath", () => {
  it("allows known prefixes and nested paths", () => {
    expect(isBffAllowedPath("api/emails")).toBe(true);
    expect(isBffAllowedPath("api/emails/status")).toBe(true);
    expect(isBffAllowedPath("api/roles")).toBe(true);
    expect(isBffAllowedPath("api/roles/assignments")).toBe(true);
    expect(isBffAllowedPath("api/logs")).toBe(true);
    expect(isBffAllowedPath("api/logs/export")).toBe(true);
    expect(isBffAllowedPath("/api/orders/queue")).toBe(true);
    expect(isBffAllowedPath("api/books/summaries")).toBe(true);
    expect(isBffAllowedPath("api/books/inventory/sessions/open")).toBe(true);
    expect(isBffAllowedPath("api/books/lookup/exist")).toBe(true);
    expect(isBffAllowedPath("api/books/lookup/isbn/9780131103627")).toBe(true);
    expect(isBffAllowedPath("api/bookings/reports/summary")).toBe(true);
    expect(isBffAllowedPath("api/bookings/history/class")).toBe(true);
    expect(isBffAllowedPath("api/admin/alerts")).toBe(true);
    expect(isBffAllowedPath("api/logs/purge")).toBe(true);
    expect(isBffAllowedPath("api/emails/purge")).toBe(true);
    expect(isBffAllowedPath("api/admin/audit-logs/purge")).toBe(true);
    expect(isBffAllowedPath("health")).toBe(true);
  });

  it("rejects empty, traversal, unknown, dead, and internal paths", () => {
    expect(isBffAllowedPath("")).toBe(false);
    expect(isBffAllowedPath("api/../secret")).toBe(false);
    expect(isBffAllowedPath("api/internal/emails")).toBe(false);
    expect(isBffAllowedPath("api/secrets")).toBe(false);
    expect(isBffAllowedPath("api/library-ops")).toBe(false);
    expect(isBffAllowedPath("api/workers")).toBe(false);
    expect(isBffAllowedPath("api/bookings/internal/foo")).toBe(false);
  });

  it("exposes the staff tooling prefixes", () => {
    expect(BFF_ALLOWED_PREFIXES).toEqual(
      expect.arrayContaining([
        "api/emails",
        "api/roles",
        "api/logs",
        "api/orders",
        "api/bookings",
        "api/gateway",
        "api/relations",
        "api/cache",
      ]),
    );
    expect(BFF_ALLOWED_PREFIXES).not.toContain("api/library-ops");
    expect(BFF_ALLOWED_PREFIXES).not.toContain("api/workers");
  });
});

describe("isBffStaffOnlyPath", () => {
  it("flags staff-only prefixes (session cookie required)", () => {
    for (const path of [
      "api/admin/overview",
      "api/cache",
      "api/messaging/send",
      "/api/roles/assignments",
      "api/logs",
      "api/orders/queue",
      "api/emails",
      "api/gateway/routes",
    ]) {
      expect(isBffStaffOnlyPath(path)).toBe(true);
    }
  });

  it("keeps reader-facing prefixes open (server enforces)", () => {
    expect(isBffStaffOnlyPath("api/bookings")).toBe(false);
    expect(isBffStaffOnlyPath("api/books/summaries")).toBe(false);
    expect(isBffStaffOnlyPath("api/books/lookup/exist")).toBe(false);
    expect(isBffStaffOnlyPath("api/auth/me")).toBe(false);
    expect(isBffStaffOnlyPath("api/administrator")).toBe(false);
  });
});
