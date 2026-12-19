import { describe, expect, it } from "vitest";
import {
  alertCanOpen,
  alertHeadline,
  clampKeepDays,
  formatAlertBytes,
  formatAlertPercent,
} from "@/lib/admin/staff-ops";
import { mapBookingHistory } from "@/lib/bookings/history-map";
import { isAdminHttpStatus } from "@/lib/admin/http";

describe("clampKeepDays", () => {
  it("clamps to backend range 7–3650 and defaults invalid values", () => {
    expect(clampKeepDays(90)).toBe(90);
    expect(clampKeepDays(1)).toBe(7);
    expect(clampKeepDays(9999)).toBe(3650);
    expect(clampKeepDays(Number.NaN)).toBe(90);
  });
});

describe("mapBookingHistory", () => {
  it("maps booking items and trims class/email", () => {
    const mapped = mapBookingHistory({
      borrowerEmail: " eva@spst.sk ",
      className: " 3.A ",
      total: 2,
      open: 1,
      overdue: 0,
      items: [
        {
          id: "11111111-1111-1111-1111-111111111111",
          bookId: "22222222-2222-2222-2222-222222222222",
          borrowerName: "Eva",
          borrowerEmail: "eva@spst.sk",
          status: 1,
          reservedAt: "2026-01-01T00:00:00Z",
          dueDate: "2026-01-15T00:00:00Z",
        },
      ],
    });
    expect(mapped.borrowerEmail).toBe("eva@spst.sk");
    expect(mapped.className).toBe("3.A");
    expect(mapped.items[0]?.borrowerName).toBe("Eva");
    expect(mapped.items[0]?.status).toBe(1);
  });
});

describe("alertHeadline", () => {
  it("prefers Slovak title over the short message", () => {
    expect(
      alertHeadline({
        title: "Chybové záznamy v logoch",
        message: "Za posledných 24 hodín pribudlo 30 chybových záznamov.",
      }),
    ).toBe("Chybové záznamy v logoch");
    expect(alertHeadline({ message: "Free disk 1% on /" })).toBe(
      "Free disk 1% on /",
    );
  });
});

describe("formatAlertBytes", () => {
  it("formats host disk space in Slovak units", () => {
    expect(formatAlertBytes(512)).toBe("512 B");
    expect(formatAlertBytes(8 * 1024 * 1024 * 1024)).toMatch(/8\s?GB|8,0\s?GB/);
  });
});

describe("formatAlertPercent", () => {
  it("rounds disk ratio for the alerts panel", () => {
    expect(formatAlertPercent(0.01)).toBe("1 %");
    expect(formatAlertPercent(0.08)).toBe("8 %");
  });
});

describe("alertCanOpen", () => {
  it("keeps application logs behind the admin role", () => {
    expect(alertCanOpen("/logs", false)).toBe(false);
    expect(alertCanOpen("/logs", true)).toBe(true);
    expect(alertCanOpen("/tools/health", false)).toBe(true);
    expect(alertCanOpen(undefined, true)).toBe(false);
  });
});

describe("isAdminHttpStatus", () => {
  it("reads react-admin HttpError status", () => {
    expect(isAdminHttpStatus({ status: 404 }, 404)).toBe(true);
    expect(isAdminHttpStatus({ status: 500 }, 404)).toBe(false);
    expect(isAdminHttpStatus(new Error("x"), 404)).toBe(false);
  });
});
