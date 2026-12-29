import { afterEach, describe, expect, it, vi } from "vitest";
import {
  resolveAdminInternalApiKey,
  resolveAnalyticsInternalApiKey,
} from "@/lib/auth/internal-api-key";

describe("resolveAdminInternalApiKey", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.InternalApi__IncomingKey_AdminService;
    delete process.env.InternalApi__IncomingKey_AnalyticsService;
    delete process.env.InternalApi__SharedKey;
  });

  it("prefers the Admin IncomingKey", () => {
    process.env.InternalApi__IncomingKey_AdminService =
      "admin-incoming-key-at-least-32chars!!";
    process.env.InternalApi__SharedKey = "shared-key-should-not-win-here!!!!";
    expect(resolveAdminInternalApiKey()).toBe(
      "admin-incoming-key-at-least-32chars!!",
    );
  });

  it("falls back to the development shared key outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(resolveAdminInternalApiKey()).toBe("spst-dev-internal-key-change-me");
  });

  it("prefers the Analytics IncomingKey", () => {
    process.env.InternalApi__IncomingKey_AnalyticsService =
      "analytics-incoming-key-at-least-32ch";
    process.env.InternalApi__SharedKey = "shared-key-should-not-win-here!!!!";
    expect(resolveAnalyticsInternalApiKey()).toBe(
      "analytics-incoming-key-at-least-32ch",
    );
  });
});
