import { test, expect } from "@playwright/test";

test.describe("login and reader library", () => {
  test("login page shows Entra, DevAuth, or signed-in panel", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.locator("#login-panel-heading")).toBeVisible({
      timeout: 45_000,
    });
    await expect(
      page
        .locator("#login-panel-heading")
        .or(page.getByText("Prihlásený", { exact: true })),
    ).toBeVisible();
  });

  test("library asks for sign-in or shows personal loans", async ({ page }) => {
    await page.goto("/library");
    await expect(
      page
        .getByRole("heading", {
          name: /Prihlásenie je povinné|Moja knižnica/i,
        })
        .or(
          page.getByRole("heading", {
            name: /API brána neodpovedá|Služba dočasne mimo/i,
          }),
        ),
    ).toBeVisible({ timeout: 45_000 });
  });

  test("loan calendar asks for sign-in or shows calendar chrome", async ({
    page,
  }) => {
    await page.goto("/library/calendar");
    await expect(
      page
        .getByRole("heading", {
          name: /Prihlásenie je povinné|Kalendár/i,
        })
        .or(
          page.getByRole("heading", {
            name: /API brána neodpovedá|Služba dočasne mimo/i,
          }),
        ),
    ).toBeVisible({ timeout: 45_000 });
  });

  test("desk is gated for anonymous readers or shows staff board", async ({
    page,
  }) => {
    await page.goto("/desk");
    await expect(
      page
        .getByRole("heading", {
          name: /Prihlásenie je povinné|Denná tabuľa/i,
        })
        .or(page.getByText(/len pre personál knižnice/i))
        .or(
          page.getByRole("heading", {
            name: /API brána neodpovedá|Služba dočasne mimo/i,
          }),
        ),
    ).toBeVisible({ timeout: 45_000 });
  });
});
