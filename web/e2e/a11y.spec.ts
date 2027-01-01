import { test, expect } from "@playwright/test";
import { dismissOptionalCookies } from "./helpers";

test.describe("accessibility", () => {
  test("cookie dialog takes focus and can be dismissed from the keyboard path", async ({
    page,
  }) => {
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: /Cookies a súkromie/i });
    await expect(dialog).toBeVisible({ timeout: 45_000 });
    await expect(dialog).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: /^Cookies$/i }).first(),
    ).toBeFocused();
    await page.getByRole("button", { name: /Odmietnuť voliteľné/i }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("footer keeps a text address and OpenStreetMap link without the map", async ({
    page,
  }) => {
    await page.goto("/");
    await dismissOptionalCookies(page);
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByText(/Komenského 5, Bardejov/i)).toBeVisible();
    await expect(
      footer.getByText(/sídli v budove školy na adrese/i),
    ).toBeVisible();
    await expect(
      footer.getByRole("link", { name: /Otvoriť v OpenStreetMap/i }),
    ).toBeVisible();
    await expect(footer.locator("iframe[title^='Mapa školy']")).toHaveCount(0);
  });

  test("skip link focuses main catalogue content", async ({ page }) => {
    await page.goto("/books");
    await dismissOptionalCookies(page);
    const skip = page.getByRole("link", { name: /Preskočiť na obsah/i });
    await skip.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });

  test("accessibility statement lists built-in support", async ({ page }) => {
    await page.goto("/accessibility");
    await dismissOptionalCookies(page);
    await expect(
      page.getByRole("heading", { name: /Vstavaná podpora v katalógu/i }),
    ).toBeVisible();
    await expect(page.getByText(/Sluchovo postihnutí/i)).toBeVisible();
  });

  test("loaded book rows expose list position", async ({ page }) => {
    await page.goto("/books");
    const catalogHeading = page.getByRole("heading", { name: /Knižný fond/i });
    const offlineHeading = page.getByRole("heading", {
      name: /Katalóg kníh nedostupný|API brána neodpovedá|Služba dočasne mimo/i,
    });
    await expect(catalogHeading.or(offlineHeading)).toBeVisible({
      timeout: 45_000,
    });
    test.skip(
      !(await catalogHeading.isVisible()),
      "Catalog rows need the API",
    );

    const list = page.getByRole("list", { name: /Výsledky kníh/i });
    await expect(list).toBeVisible();
    const first = list.getByRole("listitem").first();
    await expect(first).toHaveAttribute("aria-posinset", "1");
    const setSize = await first.getAttribute("aria-setsize");
    expect(Number(setSize)).toBeGreaterThan(0);
    await expect(first.getByText(/^1 z \d+$/)).toBeAttached();
  });
});
