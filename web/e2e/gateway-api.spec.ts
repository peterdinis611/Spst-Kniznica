import { test, expect } from "@playwright/test";
import {
  entraEnabled,
  expectStaffAnonymousOutcome,
  gatewayURL,
  probeGatewayOrSkip,
} from "./helpers";

test.describe("gateway catalog API (optional)", () => {
  test("GET /api/books returns a page payload", async ({ request }) => {
    await probeGatewayOrSkip(request);

    const res = await request.get(`${gatewayURL}/api/books?page=1&pageSize=5`, {
      timeout: 10_000,
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty("items");
    expect(Array.isArray(body.items)).toBe(true);
    expect(body).toHaveProperty("totalCount");
  });

  test("GET /api/books/{id} returns the first catalog title", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);

    const list = await request.get(`${gatewayURL}/api/books?page=1&pageSize=1`, {
      timeout: 10_000,
    });
    expect(list.status()).toBe(200);
    const page = (await list.json()) as {
      items?: Array<{ id: string; title: string }>;
    };
    const first = page.items?.[0];
    test.skip(!first, "Catalog is empty");
    if (!first) return;

    const detail = await request.get(`${gatewayURL}/api/books/${first.id}`, {
      timeout: 10_000,
    });
    expect(detail.status()).toBe(200);
    const body = await detail.json();
    expect(body.id).toBe(first.id);
    expect(body.title).toBe(first.title);
  });

  test("GET /api/books?search=1984 returns a page payload", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);

    const res = await request.get(
      `${gatewayURL}/api/books?search=1984&page=1&pageSize=5`,
      { timeout: 10_000 },
    );
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.items)).toBe(true);
  });

  test("GET /api/authors and /api/categories respond", async ({ request }) => {
    await probeGatewayOrSkip(request);

    const authors = await request.get(
      `${gatewayURL}/api/authors?page=1&pageSize=5`,
      { timeout: 10_000 },
    );
    const categories = await request.get(
      `${gatewayURL}/api/categories?page=1&pageSize=5`,
      { timeout: 10_000 },
    );

    expect(authors.status()).toBe(200);
    expect(categories.status()).toBe(200);
    const authorPage = (await authors.json()) as {
      items?: Array<{ id: string }>;
    };
    const categoryPage = (await categories.json()) as {
      items?: Array<{ id: string }>;
    };
    expect(Array.isArray(authorPage.items)).toBe(true);
    expect(Array.isArray(categoryPage.items)).toBe(true);

    const authorId = authorPage.items?.[0]?.id;
    const categoryId = categoryPage.items?.[0]?.id;
    test.skip(!authorId || !categoryId, "Catalog authors or categories are empty");

    const author = await request.get(`${gatewayURL}/api/authors/${authorId}`, {
      timeout: 10_000,
    });
    const category = await request.get(
      `${gatewayURL}/api/categories/${categoryId}`,
      { timeout: 10_000 },
    );
    expect(author.status()).toBe(200);
    expect(category.status()).toBe(200);
  });

  test("unknown book id returns 404", async ({ request }) => {
    await probeGatewayOrSkip(request);

    const res = await request.get(
      `${gatewayURL}/api/books/00000000-0000-4000-8000-00000000ffff`,
      { timeout: 10_000 },
    );
    expect(res.status()).toBe(404);
  });

  test("catalog cursor pages respond", async ({ request }) => {
    await probeGatewayOrSkip(request);

    for (const path of [
      "/api/books/cursor?limit=5",
      "/api/authors/cursor?limit=5",
      "/api/categories/cursor?limit=5",
    ]) {
      const res = await request.get(`${gatewayURL}${path}`, { timeout: 10_000 });
      expect(res.status(), path).toBe(200);
    }
  });

  test("GET /api/auth/config is anonymous", async ({ request }) => {
    await probeGatewayOrSkip(request);

    const res = await request.get(`${gatewayURL}/api/auth/config`, {
      timeout: 5_000,
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty("enabled");
  });

  test("GET /api/auth/roles lists school roles", async ({ request }) => {
    await probeGatewayOrSkip(request);

    const res = await request.get(`${gatewayURL}/api/auth/roles`, {
      timeout: 5_000,
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual(
      expect.arrayContaining(["Reader", "Librarian", "Admin", "Teacher"]),
    );
  });

  test("GET /api/bookings/policy is public", async ({ request }) => {
    await probeGatewayOrSkip(request);

    const res = await request.get(`${gatewayURL}/api/bookings/policy`, {
      timeout: 8_000,
    });
    expect(res.status()).toBe(200);
  });

  test("internal service paths are not published on the gateway", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);

    const res = await request.get(`${gatewayURL}/api/internal/roles`, {
      timeout: 5_000,
    });
    expect([401, 403, 404]).toContain(res.status());
  });

  test("GET /api/auth/me is anonymous or DevAuth", async ({ request }) => {
    await probeGatewayOrSkip(request);
    const entra = await entraEnabled(request);
    const res = await request.get(`${gatewayURL}/api/auth/me`, {
      timeout: 5_000,
    });
    if (entra) {
      expect([200, 401]).toContain(res.status());
      if (res.status() === 200) {
        const body = await res.json();
        expect(body.isAuthenticated).toBeFalsy();
      }
    } else {
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body).toHaveProperty("isAuthenticated");
    }
  });

  test("staff export without token is unauthorized under Entra", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);

    const res = await expectStaffAnonymousOutcome(
      request,
      `${gatewayURL}/api/books/export?take=10`,
      { Accept: "text/csv" },
    );
    if (res.status() === 200) {
      expect(res.headers()["content-type"] ?? "").toMatch(/csv|text\/plain|octet-stream/i);
    }
  });
});
