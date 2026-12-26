import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "@playwright/test";

const gatewayURL =
  process.env.PLAYWRIGHT_GATEWAY_URL ?? "http://localhost:5200";
const requireGateway = process.env.PLAYWRIGHT_REQUIRE_GATEWAY === "1";
const webURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

async function probeGatewayOrSkip(request: APIRequestContext) {
  try {
    const live = await request.get(`${gatewayURL}/health`, { timeout: 3_000 });
    if (!live.ok()) {
      test.skip(!requireGateway, `Gateway unhealthy at ${gatewayURL}`);
      throw new Error(`Gateway unhealthy at ${gatewayURL}`);
    }
  } catch (err) {
    test.skip(!requireGateway, `Gateway not reachable at ${gatewayURL}`);
    throw err;
  }
}

test.describe("security headers", () => {
  test("Next responses expose baseline hardening headers", async ({
    request,
  }) => {
    const res = await request.get(`${webURL}/`, { timeout: 15_000 });
    expect(res.ok()).toBeTruthy();
    const headers = res.headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBeTruthy();
    expect(
      headers["content-security-policy"] ||
        headers["content-security-policy-report-only"],
    ).toBeTruthy();
  });

  test("Gateway health exposes API security headers when stack is up", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);
    const res = await request.get(`${gatewayURL}/health`, { timeout: 5_000 });
    expect(res.ok()).toBeTruthy();
    const headers = res.headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"] ?? "").toContain("default-src");
  });
});
