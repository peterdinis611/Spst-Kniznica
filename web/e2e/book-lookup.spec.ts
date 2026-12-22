import { test, expect } from "@playwright/test";
import {
  entraEnabled,
  gatewayURL,
  probeGatewayOrSkip,
} from "./helpers";

const adminGate = /Správa|Admin|prihlás|Entra|bez prístupu|Nie si prihlásený|Presmerovávam/i;

test.describe("admin book existence lookup UI", () => {
  test("lookup tool shows form or staff auth gate", async ({ page }) => {
    await page.goto("/admin#/tools/lookup");
    await expect(page.locator("body")).toBeVisible();
    await expect(page.getByText("Načítavam admin…")).toHaveCount(0, {
      timeout: 45_000,
    });

    const title = page.getByRole("heading", { name: /Dohľadať knihu/i });
    const gate = page.getByText(adminGate).first();
    const loginHeading = page.locator("#login-panel-heading");
    await expect(title.or(gate).or(loginHeading)).toBeVisible({
      timeout: 45_000,
    });
  });

  test("short query stays on the client when the tool is reachable", async ({
    page,
  }) => {
    await page.goto("/admin#/tools/lookup");
    const title = page.getByRole("heading", { name: /Dohľadať knihu/i });
    await expect(
      title
        .or(page.getByText(adminGate).first())
        .or(page.locator("#login-panel-heading")),
    ).toBeVisible({ timeout: 45_000 });

    test.skip(!(await title.isVisible()), "Lookup tool requires staff session");

    await page.getByLabel(/ISBN, názov alebo autor/i).fill("a");
    await page.getByRole("button", { name: /Dohľadať/i }).click();
    await expect(
      page.getByText(/Zadaj aspoň 2 znaky/i),
    ).toBeVisible({ timeout: 10_000 });
  });

  test("staff can look up a catalog title when DevAuth admin is on", async ({
    page,
    request,
  }) => {
    await probeGatewayOrSkip(request);

    await page.goto("/admin#/tools/lookup");
    const title = page.getByRole("heading", { name: /Dohľadať knihu/i });
    await expect(
      title
        .or(page.getByText(adminGate).first())
        .or(page.locator("#login-panel-heading")),
    ).toBeVisible({ timeout: 45_000 });
    test.skip(!(await title.isVisible()), "Lookup tool requires staff session");

    await page.getByLabel(/ISBN, názov alebo autor/i).fill("1984");
    await page.getByRole("button", { name: /Dohľadať/i }).click();
    await expect(page.getByText(/Výsledok ·/i)).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByRole("heading", {
        name: /Je vo fonde aj online|Je vo fonde|Nie je vo fonde|Nenašlo sa|Vo fonde nie je/i,
      }),
    ).toBeVisible();
    await expect(page.getByText(/^Fond$/i).first()).toBeVisible();
    await expect(page.getByText(/^Online$/i).first()).toBeVisible();
    await expect(page.getByText(/Dohľadať ručne online/i)).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Open Library/i }),
    ).toBeVisible();
  });

  test("book show lists Open Library / Google / WorldCat links", async ({
    page,
    request,
  }) => {
    await probeGatewayOrSkip(request);

    const books = await request.get(
      `${gatewayURL}/api/books?page=1&pageSize=1`,
      { timeout: 10_000 },
    );
    expect(books.ok()).toBeTruthy();
    const payload = (await books.json()) as { items?: Array<{ id: string }> };
    const id = payload.items?.[0]?.id;
    test.skip(!id, "Catalog has no books");

    await page.goto(`/admin#/books/${id}/show`);
    const online = page.getByText(/Overiť online/i);
    await expect(
      online
        .or(page.getByText(adminGate).first())
        .or(page.locator("#login-panel-heading")),
    ).toBeVisible({ timeout: 45_000 });
    test.skip(!(await online.isVisible()), "Book show requires staff session");

    await expect(page.getByRole("link", { name: "Open Library" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Google Books" })).toBeVisible();
    await expect(page.getByRole("link", { name: "WorldCat" })).toBeVisible();
  });
});

test.describe("gateway book lookup API (optional)", () => {
  test("GET lookup/exist without token is staff-gated or DevAuth", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);
    const entra = await entraEnabled(request);
    const res = await request.get(
      `${gatewayURL}/api/books/lookup/exist?q=1984`,
      { timeout: 25_000 },
    );

    if (entra) {
      expect([401, 403]).toContain(res.status());
      return;
    }

    expect([200, 401, 403]).toContain(res.status());
    if (res.status() !== 200) return;

    const body = await res.json();
    expect(body.query).toBe("1984");
    expect(typeof body.catalogExists).toBe("boolean");
    expect(Array.isArray(body.catalogMatches)).toBe(true);
    expect(Array.isArray(body.onlineMatches)).toBe(true);
    expect(Array.isArray(body.onlineLinks)).toBe(true);
    for (const link of body.onlineLinks as Array<{ url?: string }>) {
      expect(String(link.url ?? "")).toMatch(/^https:\/\//);
    }
  });

  test("GET lookup/exist rejects a one-character query when staff can call it", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);
    const probe = await request.get(
      `${gatewayURL}/api/books/lookup/exist?q=1984`,
      { timeout: 25_000 },
    );
    test.skip(probe.status() !== 200, "Staff lookup is not available anonymously");

    const res = await request.get(`${gatewayURL}/api/books/lookup/exist?q=a`, {
      timeout: 10_000,
    });
    expect(res.status()).toBe(400);
  });

  test("GET lookup/exist rejects markup in the query when staff can call it", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);
    const probe = await request.get(
      `${gatewayURL}/api/books/lookup/exist?q=1984`,
      { timeout: 25_000 },
    );
    test.skip(probe.status() !== 200, "Staff lookup is not available anonymously");

    const res = await request.get(
      `${gatewayURL}/api/books/lookup/exist?q=${encodeURIComponent("<script>")}`,
      { timeout: 10_000 },
    );
    expect(res.status()).toBe(400);
  });

  test("GET lookup/isbn is staff-gated or returns metadata", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);
    const entra = await entraEnabled(request);
    const res = await request.get(
      `${gatewayURL}/api/books/lookup/isbn/9780451524935`,
      { timeout: 25_000 },
    );

    if (entra) {
      expect([401, 403]).toContain(res.status());
      return;
    }

    expect([200, 401, 403, 404]).toContain(res.status());
    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toHaveProperty("title");
    }
  });

  test("GET copies/lookup is staff-gated or answers for a missing code", async ({
    request,
  }) => {
    await probeGatewayOrSkip(request);
    const entra = await entraEnabled(request);
    const res = await request.get(
      `${gatewayURL}/api/books/copies/lookup?code=NO-SUCH-COPY`,
      { timeout: 10_000 },
    );

    if (entra) {
      expect([401, 403]).toContain(res.status());
      return;
    }

    expect([200, 400, 401, 403, 404]).toContain(res.status());
  });
});
