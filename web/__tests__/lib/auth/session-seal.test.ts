import { afterEach, describe, expect, it, vi } from "vitest";
import { DEV_SESSION_PLACEHOLDER } from "@/lib/auth/session-constants";
import { sealAccessToken, unsealAccessToken } from "@/lib/auth/session-seal";

describe("session-seal", () => {
  const prev = process.env.SPST_SESSION_SECRET;

  afterEach(() => {
    if (prev === undefined) delete process.env.SPST_SESSION_SECRET;
    else process.env.SPST_SESSION_SECRET = prev;
  });

  it("round-trips an access token", async () => {
    process.env.SPST_SESSION_SECRET = "test-session-secret-at-least-32chars";
    const sealed = await sealAccessToken("eyJhbGciOiJIUzI1NiJ9.test");
    expect(sealed.startsWith("v2.")).toBe(true);
    expect(sealed).not.toContain("eyJ");
    await expect(unsealAccessToken(sealed)).resolves.toBe(
      "eyJhbGciOiJIUzI1NiJ9.test",
    );
  });

  it("rejects tampered ciphertext", async () => {
    process.env.SPST_SESSION_SECRET = "test-session-secret-at-least-32chars";
    const sealed = await sealAccessToken("token-value");
    const bad = `${sealed.slice(0, -4)}abcd`;
    await expect(unsealAccessToken(bad)).resolves.toBeNull();
  });

  it("rejects raw JWT in non-dev seal path", async () => {
    await expect(
      unsealAccessToken("eyJhbGciOiJIUzI1NiJ9.payload.sig"),
    ).resolves.toBeNull();
  });

  it("rejects an expired sealed session", async () => {
    process.env.SPST_SESSION_SECRET = "test-session-secret-at-least-32chars";
    const sealed = await sealAccessToken("token-value");
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);
    await expect(unsealAccessToken(sealed)).resolves.toBeNull();
    vi.useRealTimers();
  });

  it("allows plaintext DevAuth placeholder only outside production seal", async () => {
    // Vitest runs with NODE_ENV=test (not production) — plaintext placeholder is accepted.
    await expect(
      unsealAccessToken(DEV_SESSION_PLACEHOLDER),
    ).resolves.toBe(DEV_SESSION_PLACEHOLDER);
  });
});
