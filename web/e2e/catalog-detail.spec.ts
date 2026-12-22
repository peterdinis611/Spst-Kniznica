import { test, expect } from "@playwright/test";
import { waitForCatalogOrOffline } from "./helpers";

const missingId = "00000000-0000-4000-8000-000000000099";

test.describe("catalog detail pages", () => {
  test("opens the first book from the fond list", async ({ page }) => {
    const heading = await waitForCatalogOrOffline(page, /Knižný fond/i);
    test.skip(!(await heading.isVisible()), "Catalog requires API");

    const firstBook = page.locator('a[href^="/books/"]').first();
    await expect(firstBook).toBeVisible();
    const href = await firstBook.getAttribute("href");
    expect(href).toMatch(/^\/books\/[0-9a-f-]{36}$/i);

    await firstBook.click();
    await expect(page).toHaveURL(/\/books\/[0-9a-f-]{36}/i);
    await expect(page.locator("h1")).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText(/Dostupné|Nedostupné|Málo kusov/i).first()).toBeVisible();
  });

  test("unknown book id renders Slovak 404", async ({ page }) => {
    await page.goto(`/books/${missingId}`);
    const notFound = page.getByRole("heading", { name: /Stránka neexistuje/i });
    const offline = page.getByRole("heading", {
      name: /API brána neodpovedá|Služba dočasne mimo|Katalóg kníh nedostupný/i,
    });
    await expect(notFound.or(offline)).toBeVisible({ timeout: 45_000 });
  });

  test("opens the first author detail when the list loads", async ({ page }) => {
    await page.goto("/authors");
    const heading = page.getByRole("heading", { name: /Autori fondu/i });
    const offline = page.getByRole("heading", {
      name: /Autori nedostupní|API brána neodpovedá|Služba dočasne mimo/i,
    });
    await expect(heading.or(offline)).toBeVisible({ timeout: 45_000 });
    test.skip(!(await heading.isVisible()), "Authors require API");

    const firstAuthor = page.locator('a[href^="/authors/"]').first();
    await expect(firstAuthor).toBeVisible();
    await firstAuthor.click();
    await expect(page).toHaveURL(/\/authors\/[0-9a-f-]{36}/i);
    await expect(page.locator("h1")).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText(/^Autor$/i).first()).toBeVisible();
  });

  test("opens the first category detail when the list loads", async ({
    page,
  }) => {
    await page.goto("/categories");
    const heading = page.getByRole("heading", { name: /Žánre a rady/i });
    const offline = page.getByRole("heading", {
      name: /nedostupn|API brána neodpovedá|Služba dočasne mimo/i,
    });
    await expect(heading.or(offline)).toBeVisible({ timeout: 45_000 });
    test.skip(!(await heading.isVisible()), "Categories require API");

    const firstCategory = page.locator('a[href^="/categories/"]').first();
    await expect(firstCategory).toBeVisible();
    await firstCategory.click();
    await expect(page).toHaveURL(/\/categories\/[0-9a-f-]{36}/i);
    await expect(page.locator("h1")).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText(/Tituly vo fonde/i)).toBeVisible();
  });

  test("searching the fond keeps the query and filters results when API is up", async ({
    page,
  }) => {
    const heading = await waitForCatalogOrOffline(page, /Knižný fond/i);
    test.skip(!(await heading.isVisible()), "Catalog requires API");

    const searchbox = page.getByRole("searchbox", {
      name: /Vyhľadávanie v katalógu/i,
    });
    await searchbox.fill("1984");
    await searchbox.press("Enter");
    await expect(page).toHaveURL(/search=1984/);
    await expect(
      page.getByRole("link", { name: /1984/i }).or(page.getByText(/Žiadn/i)),
    ).toBeVisible({ timeout: 45_000 });
  });
});
