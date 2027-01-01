import { describe, expect, it } from "vitest";
import { ApiHttpError } from "@/lib/api/errors";
import { statusFromRouteError } from "@/lib/ops/route-error-status";

describe("statusFromRouteError", () => {
  it("uses ApiHttpError.status when present", () => {
    expect(
      statusFromRouteError(
        new ApiHttpError(429, "/api/books", "Prekročený limit požiadaviek."),
      ),
    ).toBe(429);
  });

  it("reads API 429 from a serialized message", () => {
    expect(
      statusFromRouteError(
        new Error("API 429: Prekročený limit požiadaviek. Skús to o chvíľu znova."),
      ),
    ).toBe(429);
  });

  it("treats throttle copy without a status code as 429", () => {
    expect(
      statusFromRouteError(
        new Error("Prekročený limit požiadaviek. Skús to o chvíľu znova."),
      ),
    ).toBe(429);
  });

  it("keeps unknown crashes as 500", () => {
    expect(statusFromRouteError(new Error("Neočakávaná chyba stránky"))).toBe(
      500,
    );
  });

  it("maps forbidden and timeout API errors to their pages", () => {
    expect(
      statusFromRouteError(new ApiHttpError(403, "/api/admin", "API 403")),
    ).toBe(403);
    expect(
      statusFromRouteError(new ApiHttpError(504, "/api/books", "API 504")),
    ).toBe(504);
  });

  it("maps method and media errors onto the 400 page", () => {
    expect(
      statusFromRouteError(new ApiHttpError(405, "/api/books", "API 405")),
    ).toBe(400);
  });
});
