import { describe, expect, it } from "vitest";
import type { ReaderCalendarItem } from "@/lib/bookings/calendar";
import {
  groupLoansByDueDay,
  localDateKey,
  monthGrid,
  monthTitleSk,
} from "@/lib/bookings/calendar";
import { BOOKING_STATUS } from "@/lib/bookings/status";

const sample = (dueDate: string, id: string): ReaderCalendarItem => ({
  id,
  bookId: id,
  bookTitle: id,
  bookAuthor: "Autor",
  status: BOOKING_STATUS.active,
  dueDate,
  reservedAt: dueDate,
  borrowedAt: dueDate,
  pickupBy: null,
  renewalCount: 0,
  canRenew: true,
});

describe("loan calendar helpers", () => {
  it("starts the month grid on Monday", () => {
    const cells = monthGrid(2026, 11);
    expect(cells).toHaveLength(42);
    expect(cells[0]?.getDay()).toBe(1);
    expect(localDateKey(cells[0]!)).toBe("2026-11-30");
    expect(cells.some((cell) => localDateKey(cell) === "2026-12-01")).toBe(true);
  });

  it("groups loans by local due day", () => {
    const groups = groupLoansByDueDay([
      sample("2026-12-21T15:00:00", "a"),
      sample("2026-12-21T18:00:00", "b"),
      sample("2026-12-22T10:00:00", "c"),
    ]);
    expect(groups.get("2026-12-21")?.map((item) => item.id)).toEqual(["a", "b"]);
    expect(groups.get("2026-12-22")).toHaveLength(1);
  });

  it("capitalizes the Slovak month title", () => {
    expect(monthTitleSk(2026, 11)).toMatch(/2026/);
    expect(monthTitleSk(2026, 11)[0]).toBe(monthTitleSk(2026, 11)[0]?.toUpperCase());
  });
});
