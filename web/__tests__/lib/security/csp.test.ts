import { describe, expect, it } from "vitest";
import { buildAppCsp, createCspNonce } from "@/lib/security/csp";

const env = {
  isDev: false,
  isProd: true,
  apiOrigin: "https://api.example.test",
};

describe("buildAppCsp", () => {
  it("blocks script attributes and allows Next hydration inline scripts", () => {
    const csp = buildAppCsp(env);
    expect(csp).toContain("script-src-attr 'none'");
    expect(csp).toMatch(/script-src [^;]*'unsafe-inline'/);
    expect(csp).toContain("https://api.example.test");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("allows unsafe-eval only in development", () => {
    const prod = buildAppCsp(env);
    expect(prod).not.toContain("'unsafe-eval'");
    const dev = buildAppCsp({ ...env, isDev: true, isProd: false });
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
