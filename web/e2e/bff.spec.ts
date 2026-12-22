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

  test("book existence lookup is on the allowlist", async ({ request }) => {
    const res = await request.get("/api/bff/api/books/lookup/exist?q=1984", {
      timeout: 25_000,
    });
    expect(res.status()).not.toBe(404);
    expect([200, 400, 401, 403, 502]).toContain(res.status());
    if (res.status() === 403) {
      const body = await res.json();
      expect(String(body.detail ?? "")).not.toMatch(/nie je povolená cez BFF/i);
    }
    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toHaveProperty("catalogExists");
      expect(body).toHaveProperty("onlineLinks");
      expect(Array.isArray(body.onlineLinks)).toBe(true);
    }
  });
});
