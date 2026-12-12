import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isTurnstileEnforced,
  isTurnstileServerConfigured,
  verifyTurnstileToken,
} from "@/lib/security/turnstile";

describe("turnstile server helpers", () => {
  const keys = [
    "TURNSTILE_ENABLED",
    "TURNSTILE_SECRET_KEY",
    "Turnstile__Enabled",
    "Turnstile__SecretKey",
  ] as const;
  const snapshot = Object.fromEntries(
    keys.map((k) => [k, process.env[k]]),
  );

  afterEach(() => {
    for (const key of keys) {
      const prev = snapshot[key];
      if (prev === undefined) delete process.env[key];
      else process.env[key] = prev;
    }
    vi.unstubAllGlobals();
  });

  function clearAll() {
    for (const key of keys) delete process.env[key];
  }

  it("detects secret from either env name", () => {
    clearAll();
    expect(isTurnstileServerConfigured()).toBe(false);
    process.env.TURNSTILE_SECRET_KEY = "secret-value";
    expect(isTurnstileServerConfigured()).toBe(true);
  });

  it("enforces only when enabled and secret present", () => {
    clearAll();
    process.env.TURNSTILE_ENABLED = "true";
    expect(isTurnstileEnforced()).toBe(false);
    process.env.TURNSTILE_SECRET_KEY = "secret-value";
    expect(isTurnstileEnforced()).toBe(true);
  });

  it("skips verify when not enforced", async () => {
    clearAll();
    await expect(verifyTurnstileToken(null)).resolves.toBe(true);
  });

  it("rejects blank token when enforced", async () => {
    clearAll();
    process.env.TURNSTILE_ENABLED = "1";
    process.env.TURNSTILE_SECRET_KEY = "secret-value";
    await expect(verifyTurnstileToken("  ")).resolves.toBe(false);
  });

  it("accepts Cloudflare success payload", async () => {
    clearAll();
    process.env.Turnstile__Enabled = "true";
    process.env.Turnstile__SecretKey = "secret-value";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ success: true }), { status: 200 }),
      ),
    );
    await expect(verifyTurnstileToken("tok", "1.2.3.4")).resolves.toBe(true);
    expect(fetch).toHaveBeenCalled();
  });

  it("rejects failure payload and HTTP errors", async () => {
    clearAll();
    process.env.TURNSTILE_ENABLED = "true";
    process.env.TURNSTILE_SECRET_KEY = "secret-value";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ success: false }), { status: 200 }),
      ),
    );
    await expect(verifyTurnstileToken("bad")).resolves.toBe(false);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("nope", { status: 500 })),
    );
    await expect(verifyTurnstileToken("bad")).resolves.toBe(false);
  });
});
