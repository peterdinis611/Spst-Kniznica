import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clientIpFromRequest,
  lastForwardedIp,
  trustProxyHeaders,
} from "@/lib/security/client-ip";

describe("client IP", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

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

  it("ignores forwarded headers in production unless the proxy is trusted", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TRUST_PROXY_HEADERS", "");
    expect(trustProxyHeaders()).toBe(false);

    const request = new Request("http://localhost/api/geocode", {
      headers: {
        "x-forwarded-for": "203.0.113.8",
        "x-real-ip": "198.51.100.9",
      },
    });
    expect(clientIpFromRequest(request)).toBe("unknown");
  });

  it("uses the last hop in production when TRUST_PROXY_HEADERS is on", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TRUST_PROXY_HEADERS", "true");
    const request = new Request("http://localhost/api/geocode", {
      headers: { "x-forwarded-for": "192.0.2.1, 203.0.113.8" },
    });
    expect(clientIpFromRequest(request)).toBe("203.0.113.8");
  });
});
