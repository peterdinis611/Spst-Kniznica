import { test, expect } from "@playwright/test";

test.describe("public pages chrome", () => {
  test("home page loads brand or catalog entry", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).toBeVisible();
    await expect(page.getByText(/knižnic|SPST|katalóg/i).first()).toBeVisible({
      timeout: 45_000,
    });
  });

  test("authors page loads catalog or gateway-offline status", async ({
    page,
  }) => {
    await page.goto("/authors");
    await expect(page.locator("body")).toBeVisible();
    // Online: Autori fondu. Offline API: 502/503 status page or error boundary.
    await expect(
      page.getByRole("heading", {
        name: /Autori fondu|Autori nedostupní|API brána neodpovedá|Služba dočasne mimo/i,
      }),
    ).toBeVisible({ timeout: 45_000 });
  });

  test("categories page loads catalog or gateway-offline status", async ({
    page,
  }) => {
    await page.goto("/categories");
    await expect(page.locator("body")).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: /Žánre a rady|nedostupn|API brána neodpovedá|Služba dočasne mimo/i,
      }),
    ).toBeVisible({ timeout: 45_000 });
  });

  test("legal pages and cookie choice are public", async ({ page }) => {
    await page.goto("/privacy");
    await expect(
      page.getByRole("heading", { name: /Ochrana osobných údajov/i }),
    ).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText(/90 dní/)).toBeVisible();

    await page.goto("/cookies");
    await expect(
      page.getByRole("heading", { name: /Cookies a úložisko/i }),
    ).toBeVisible();

    await page.goto("/accessibility");
    await expect(
      page.getByRole("heading", { name: /Vyhlásenie o prístupnosti/i }),
    ).toBeVisible();

    await page.goto("/contact");
    await expect(
      page.getByRole("heading", { name: /Kontakt a prevádzkovateľ/i }),
    ).toBeVisible();
    await expect(page.getByText("00161705 / 2020508820")).toBeVisible();

    await page.goto("/en");
    await expect(
      page.getByRole("heading", { name: /School library catalogue/i }),
    ).toBeVisible();

    await page.goto("/");
    const reject = page.getByRole("button", { name: /Odmietnuť voliteľné/i });
    await expect(reject).toBeVisible();
    await reject.click();
    await expect(reject).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: /^Vyhlásenie o prístupnosti$/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Povoliť mapu/i }),
    ).toBeVisible();

    await page.goto("/cookies");
    await page.getByRole("button", { name: /Zmeniť voľbu cookies/i }).click();
    await page.getByRole("button", { name: /Prijať voliteľné/i }).click();
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: /Povoliť mapu/i }),
    ).toHaveCount(0);
  });

  test("usage rules page warns against bots and scraping", async ({ page }) => {
    await page.goto("/usage-rules");
    await expect(
      page.getByRole("heading", { name: /Pravidlá používania/i }),
    ).toBeVisible({ timeout: 45_000 });
    await expect(
      page.getByRole("heading", { name: /^Boty a scraping$/i }),
    ).toBeVisible();
    await expect(
      page.getByText(/obmedzením alebo zablokovaním prístupu/i),
    ).toBeVisible();
  });

  test("report issue page shows the ticket form", async ({ page }) => {
    await page.goto("/report-issue");
    await expect(
      page.getByRole("heading", { name: /Nahlásiť/i }),
    ).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole("button", { name: /Odoslať tiket/i })).toBeVisible();
  });

  test("bookings page loads shell or gateway-offline status", async ({
    page,
  }) => {
    await page.goto("/bookings");
    await expect(page.locator("body")).toBeVisible();
    await expect(
      page
        .getByRole("heading", {
          name: /výpožič|rezerv|API brána neodpovedá|Služba dočasne mimo/i,
        })
        .or(page.getByText(/výpožič|rezerv|prihlás/i).first()),
    ).toBeVisible({ timeout: 45_000 });
  });

  test("500 status page uses Slovak copy", async ({ page }) => {
    await page.goto("/500");
    await expect(
      page.getByRole("heading", { name: /Niečo sa pokazilo/i }),
    ).toBeVisible();
  });
});
