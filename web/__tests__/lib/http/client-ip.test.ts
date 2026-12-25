import { describe, expect, it } from "vitest";
import { clientIpFromTrustedProxy } from "@/lib/http/client-ip";

function req(headers: Record<string, string>): Request {
  return new Request("http://localhost/api/geocode", { headers });
}

describe("clientIpFromTrustedProxy", () => {
  it("uses the last X-Forwarded-For hop", () => {
    expect(
      clientIpFromTrustedProxy(
        req({ "x-forwarded-for": "198.51.100.9, 203.0.113.50" }),
      ),
    ).toBe("203.0.113.50");
  });

  it("ignores a spoofed first hop when the last hop is invalid", () => {
    expect(
      clientIpFromTrustedProxy(
        req({
          "x-forwarded-for": "203.0.113.50, not-an-ip",
          "x-real-ip": "192.0.2.10",
        }),
      ),
    ).toBe("192.0.2.10");
  });

  it("returns unknown without a trusted address", () => {
    expect(clientIpFromTrustedProxy(req({}))).toBe("unknown");
  });
});
