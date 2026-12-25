import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveAdminInternalApiKey } from "@/lib/auth/internal-api-key";

describe("resolveAdminInternalApiKey", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.InternalApi__IncomingKey_AdminService;
    delete process.env.InternalApi__SharedKey;
    delete process.env.InternalApi__RequirePerServiceKeys;
  });

  it("prefers the Admin incoming key", () => {
    process.env.InternalApi__IncomingKey_AdminService = "admin-incoming-key";
    process.env.InternalApi__SharedKey = "shared";
    expect(resolveAdminInternalApiKey()).toBe("admin-incoming-key");
  });

  it("falls back to the development shared key", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(resolveAdminInternalApiKey()).toBe("spst-dev-internal-key-change-me");
  });

  it("returns null in production without a key", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(resolveAdminInternalApiKey()).toBeNull();
  });
});
