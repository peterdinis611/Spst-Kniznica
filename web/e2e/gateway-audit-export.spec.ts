import { test, expect } from "@playwright/test";
import {
  expectStaffAnonymousOutcome,
  gatewayURL,
  probeGatewayOrSkip,
} from "./helpers";

test.describe("gateway audit export (optional)", () => {
  test("audit-logs export without token is unauthorized under Entra", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);

    const res = await expectStaffAnonymousOutcome(
      request,
      `${gatewayURL}/api/admin/audit-logs/export?format=csv&take=10`,
      { Accept: "text/csv" },
    );
    if (res.status() === 200) {
      expect(res.headers()["content-type"] ?? "").toMatch(/csv|text\/plain|json/i);
    }
  });
});
