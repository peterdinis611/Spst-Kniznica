import { test, expect } from "@playwright/test";

test.describe("Next BFF allowlist", () => {
  test("rejects paths outside the allowlist", async ({ request }) => {
    const res = await request.get("/api/bff/secret", { timeout: 45_000 });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.detail).toMatch(/nie je povolená cez BFF/i);
  });

  test("rejects internal service paths", async ({ request }) => {
    const res = await request.get("/api/bff/api/internal/roles", {
      timeout: 15_000,
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.detail).toMatch(/nie je povolená cez BFF/i);
  });

  test("path traversal does not expose staff admin data", async ({
    request,
  }) => {
    // Fetch may collapse `..` to /api/admin — still must not return 200.
    const collapsed = await request.get("/api/bff/api/books/../admin/dashboard", {
      timeout: 15_000,
    });
    expect(collapsed.status()).not.toBe(200);
    expect([401, 403, 404]).toContain(collapsed.status());

    const encoded = await request.get(
      "/api/bff/api/books/%2e%2e/admin/dashboard",
      { timeout: 15_000 },
    );
    expect(encoded.status()).not.toBe(200);
    expect([401, 403, 404]).toContain(encoded.status());
  });

  test("staff admin prefix requires a session cookie", async ({ request }) => {
    const res = await request.get("/api/bff/api/admin/dashboard", {
      timeout: 15_000,
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.detail).toMatch(/vyžaduje prihlásenie/i);
  });

  test("staff path ignores a browser Authorization header without cookie", async ({
    request,
  }) => {
    const res = await request.get("/api/bff/api/admin/dashboard", {
      timeout: 15_000,
      headers: { Authorization: "Bearer forged-e2e-token" },
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.detail).toMatch(/vyžaduje prihlásenie/i);
  });

  test("public catalog GET is proxied or 502 when gateway is down", async ({
    request,
  }) => {
    const res = await request.get("/api/bff/api/books?page=1&pageSize=1", {
      timeout: 15_000,
    });
    expect([200, 502]).toContain(res.status());
    if (res.status() === 200) {
      const body = await res.json();
      expect(Array.isArray(body.items)).toBe(true);
    }
  });

  test("public authors and categories GET are proxied or 502", async ({
    request,
  }) => {
    for (const path of [
      "/api/bff/api/authors?page=1&pageSize=1",
      "/api/bff/api/categories?page=1&pageSize=1",
    ]) {
      const res = await request.get(path, { timeout: 15_000 });
      expect([200, 502], path).toContain(res.status());
      if (res.status() === 200) {
        const body = await res.json();
        expect(Array.isArray(body.items), path).toBe(true);
      }
    }
  });

  test("book existence lookup requires a session cookie", async ({
    request,
  }) => {
    const res = await request.get("/api/bff/api/books/lookup/exist?q=1984", {
      timeout: 25_000,
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.detail).toMatch(/vyžaduje prihlásenie/i);
  });

  test("relations summary requires a session cookie", async ({ request }) => {
    const res = await request.get("/api/bff/api/relations/summary", {
      timeout: 15_000,
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.detail).toMatch(/vyžaduje prihlásenie/i);
  });
});
