import { afterEach, describe, expect, it } from "vitest";
import { resolveGatewayBase } from "@/lib/auth/gateway-base";

describe("resolveGatewayBase", () => {
  const prevGateway = process.env.GATEWAY_URL;
  const prevApi = process.env.NEXT_PUBLIC_API_URL;

  afterEach(() => {
    if (prevGateway === undefined) delete process.env.GATEWAY_URL;
    else process.env.GATEWAY_URL = prevGateway;
    if (prevApi === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = prevApi;
  });

  it("defaults to loopback gateway", () => {
    delete process.env.GATEWAY_URL;
    delete process.env.NEXT_PUBLIC_API_URL;
    expect(resolveGatewayBase()).toBe("http://127.0.0.1:5200");
  });

  it("prefers GATEWAY_URL over NEXT_PUBLIC_API_URL", () => {
    process.env.GATEWAY_URL = "http://127.0.0.1:5200/";
    process.env.NEXT_PUBLIC_API_URL = "https://example.test";
    expect(resolveGatewayBase()).toBe("http://127.0.0.1:5200");
  });

  it("falls back to NEXT_PUBLIC_API_URL and strips trailing slash", () => {
    delete process.env.GATEWAY_URL;
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:5200/";
    expect(resolveGatewayBase()).toBe("http://localhost:5200");
  });
});
