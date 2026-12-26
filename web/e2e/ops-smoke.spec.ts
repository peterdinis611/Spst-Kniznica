import { test, expect } from "@playwright/test";

test.describe("ops smoke", () => {
  test("client-error ingest rejects cross-site posts", async ({ request }) => {
    const res = await request.post("/api/ops/client-errors", {
      timeout: 15_000,
      headers: {
        "content-type": "application/json",
        origin: "https://evil.example",
      },
      data: { message: "ci smoke", path: "/books" },
    });
    expect(res.status()).toBe(403);
  });

  test("client-error ingest accepts a same-origin payload", async ({
    request,
  }) => {
    const res = await request.post("/api/ops/client-errors", {
      timeout: 15_000,
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
      },
      data: { message: "ci smoke", path: "/books" },
    });
    // Admin may be down in Next-only CI; the Next hop still answers 204.
    expect([204, 400]).toContain(res.status());
  });

  test("analytics ingest rejects cross-site posts", async ({ request }) => {
    const res = await request.post("/api/ops/analytics", {
      timeout: 15_000,
      headers: {
        "content-type": "application/json",
        origin: "https://evil.example",
      },
      data: { path: "/books" },
    });
    expect(res.status()).toBe(403);
  });

  test("analytics ingest accepts a same-origin page view", async ({
    request,
  }) => {
    const res = await request.post("/api/ops/analytics", {
      timeout: 15_000,
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
      },
      data: { path: "/books", query: "fyzika" },
    });
    expect([204, 400]).toContain(res.status());
  });

  test("support ticket ingest rejects cross-site posts", async ({ request }) => {
    const res = await request.post("/api/ops/support-tickets", {
      timeout: 15_000,
      headers: {
        "content-type": "application/json",
        origin: "https://evil.example",
      },
      data: {
        subject: "CI smoke",
        message: "Playwright overuje CSRF bránu tiketu.",
        reporterName: "CI",
        reporterEmail: "ci@spst.local",
      },
    });
    expect(res.status()).toBe(403);
  });

  test("geocode endpoint responds without leaking a 500", async ({
    request,
  }) => {
    const res = await request.get("/api/geocode", { timeout: 20_000 });
    expect([200, 404, 429, 502]).toContain(res.status());
  });
});
