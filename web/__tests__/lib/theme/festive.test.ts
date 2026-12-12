import { describe, expect, it } from "vitest";
import { isFestiveSeason } from "@/lib/theme/festive";

describe("festive season window", () => {
  it("is on in December", () => {
    expect(isFestiveSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isFestiveSeason(new Date(2026, 11, 24))).toBe(true);
    expect(isFestiveSeason(new Date(2026, 11, 31))).toBe(true);
  });

  it("is on through Three Kings (6 Jan)", () => {
    expect(isFestiveSeason(new Date(2027, 0, 1))).toBe(true);
    expect(isFestiveSeason(new Date(2027, 0, 6))).toBe(true);
  });

  it("is off after 6 Jan and before December", () => {
    expect(isFestiveSeason(new Date(2027, 0, 7))).toBe(false);
    expect(isFestiveSeason(new Date(2026, 5, 15))).toBe(false);
    expect(isFestiveSeason(new Date(2026, 10, 30))).toBe(false);
  });
});
