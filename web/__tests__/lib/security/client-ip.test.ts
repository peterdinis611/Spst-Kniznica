import { describe, expect, it } from "vitest";
import { clientIpFromRequest, lastForwardedIp } from "@/lib/security/client-ip";

describe("client IP", () => {
  it("uses the last X-Forwarded-For hop", () => {
    expect(lastForwardedIp("198.51.100.9, 203.0.113.50")).toBe("203.0.113.50");
  });

  it("rejects a last hop that is not an IP", () => {
    expect(lastForwardedIp("203.0.113.50, not-an-ip")).toBeNull();
  });

  it("ignores a spoofed first hop when reading the request", () => {
    const request = new Request("http://localhost/api/geocode", {
      headers: { "x-forwarded-for": "192.0.2.1, 203.0.113.8" },
    });
    expect(clientIpFromRequest(request)).toBe("203.0.113.8");
  });
});
