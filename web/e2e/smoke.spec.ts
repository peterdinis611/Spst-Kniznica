import { test, expect } from "@playwright/test";

test.describe("public smoke", () => {
  test("books page shows catalog chrome or offline Slovak copy", async ({
    page,
  }) => {
    await page.goto("/books");

    const catalogHeading = page.getByRole("heading", {
      name: /Knižný fond/i,
    });
    const offlineHeading = page.getByRole("heading", {
      name: /Katalóg kníh nedostupný/i,
    });
    // Next-only CI: BFF cannot reach gateway → hard navigate to /502|/503.
    const gatewayDownHeading = page.getByRole("heading", {
      name: /API brána neodpovedá|Služba dočasne mimo/i,
    });

    await expect(
      catalogHeading.or(offlineHeading).or(gatewayDownHeading),
    ).toBeVisible({
      timeout: 45_000,
    });

    if (await catalogHeading.isVisible()) {
      await expect(
        page.getByRole("searchbox", { name: /Vyhľadávanie v katalógu/i }),
      ).toBeVisible();
    }
  });

  test("401 status page uses Slovak copy", async ({ page }) => {
    await page.goto("/401");
    await expect(
      page.getByRole("heading", { name: /Nie si prihlásený/i }),
    ).toBeVisible();
    await expect(
      page.getByText(/školským účtom \(Entra\)/i),
    ).toBeVisible();
  });

  test("404 status page uses Slovak copy", async ({ page }) => {
    await page.goto("/404");
    await expect(
      page.getByRole("heading", { name: /Stránka neexistuje/i }),
    ).toBeVisible();
    await expect(page.getByText(/katalógu SPST/i)).toBeVisible();
  });

  test("429 status page uses Slovak copy", async ({ page }) => {
    await page.goto("/429");
    await expect(
      page.getByRole("heading", { name: /Spomaľ na chvíľu/i }),
    ).toBeVisible();
    await expect(page.getByText(/limit požiadaviek/i)).toBeVisible();
  });
});

test.describe("public HTTP smoke", () => {
  test("legal, help and English pages return HTML", async ({ request }) => {
    const pages = [
      ["/privacy", /Ochrana osobných údajov/i],
      ["/cookies", /Cookies a úložisko/i],
      ["/accessibility", /Vyhlásenie o prístupnosti/i],
      ["/contact", /00161705/],
      ["/en", /School library catalogue/i],
      ["/en/privacy", /Privacy/i],
      ["/en/cookies", /Cookies and storage/i],
      ["/en/accessibility", /Accessibility statement/i],
      ["/en/contact", /Contact/i],
      ["/usage-rules", /Pravidlá používania/i],
      ["/report-issue", /Nahlásiť/i],
      ["/login", /SPST|Prihlás|katalóg/i],
    ] as const;

    for (const [path, snippet] of pages) {
      const res = await request.get(path, { timeout: 20_000 });
      expect(res.status(), path).toBe(200);
      expect(await res.text(), path).toMatch(snippet);
    }

    const errorPage = await request.get("/500", { timeout: 20_000 });
    expect(errorPage.status()).toBe(500);
    expect(await errorPage.text()).toMatch(/Niečo sa pokazilo/i);
  });

  test("reader and desk routes stay reachable", async ({ request }) => {
    for (const path of ["/library", "/library/calendar", "/bookings", "/desk"]) {
      const res = await request.get(path, { timeout: 20_000 });
      expect([200, 401, 502, 503], path).toContain(res.status());
    }
  });

  test("BFF public catalog hops answer or report gateway down", async ({
    request,
  }) => {
    for (const path of [
      "/api/bff/api/books?page=1&pageSize=1",
      "/api/bff/api/authors?page=1&pageSize=1",
      "/api/bff/api/categories?page=1&pageSize=1",
      "/api/bff/api/bookings/policy",
      "/api/bff/api/auth/config",
    ]) {
      const res = await request.get(path, { timeout: 15_000 });
      expect([200, 502], path).toContain(res.status());
    }
  });
});

test.describe("gateway smoke (optional)", () => {
  test("gateway /health responds when stack is up", async ({ request }) => {
    const gatewayURL =
      process.env.PLAYWRIGHT_GATEWAY_URL ?? "http://localhost:5200";
    const requireGateway = process.env.PLAYWRIGHT_REQUIRE_GATEWAY === "1";

    let live: Awaited<ReturnType<typeof request.get>>;
    try {
      live = await request.get(`${gatewayURL}/health`, { timeout: 3_000 });
    } catch {
      test.skip(!requireGateway, `Gateway not reachable at ${gatewayURL}`);
      throw new Error(`Gateway not reachable at ${gatewayURL}`);
    }

    expect(live.ok()).toBeTruthy();

    const ready = await request.get(`${gatewayURL}/health/ready`, {
      timeout: 20_000,
    });
    // Ready may be 503 if Book/Booking are down — endpoint must exist.
    expect([200, 503]).toContain(ready.status());
  });
});