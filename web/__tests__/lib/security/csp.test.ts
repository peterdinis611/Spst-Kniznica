import { describe, expect, it } from "vitest";
import { buildStrictCsp, createCspNonce } from "@/lib/security/csp";

const env = {
  isDev: false,
  isProd: true,
  apiOrigin: "https://api.example.test",
};

describe("buildStrictCsp", () => {
  it("includes nonce and blocks script attributes", () => {
    const csp = buildStrictCsp("abc123", env);
    expect(csp).toContain("'nonce-abc123'");
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).toContain("script-src-attr 'none'");
    expect(csp).toMatch(/script-src [^;]*'nonce-abc123'/);
    expect(csp).not.toMatch(/script-src [^;]*'unsafe-inline'/);
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
    expect(csp).toContain("https://api.example.test");
  });

  it("allows unsafe-eval only in development", () => {
    const prod = buildStrictCsp("n", env);
    expect(prod).not.toContain("'unsafe-eval'");
    const dev = buildStrictCsp("n", { ...env, isDev: true, isProd: false });
    expect(dev).toContain("'unsafe-eval'");
  });
});

describe("createCspNonce", () => {
  it("returns a non-empty base64-ish string", () => {
    const a = createCspNonce();
    const b = createCspNonce();
    expect(a.length).toBeGreaterThan(8);
    expect(a).not.toBe(b);
  });
});
