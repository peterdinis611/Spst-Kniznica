import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

export const gatewayURL =
  process.env.PLAYWRIGHT_GATEWAY_URL ?? "http://localhost:5200";
export const requireGateway = process.env.PLAYWRIGHT_REQUIRE_GATEWAY === "1";

export async function probeGatewayOrSkip(request: APIRequestContext) {
  try {
    const live = await request.get(`${gatewayURL}/health`, { timeout: 3_000 });
    if (!live.ok()) {
      test.skip(!requireGateway, `Gateway unhealthy at ${gatewayURL}`);
      throw new Error(`Gateway unhealthy at ${gatewayURL}`);
    }
  } catch (err) {
    test.skip(!requireGateway, `Gateway not reachable at ${gatewayURL}`);
    throw err;
  }
}

/** `true` when Entra is on; `false` for DevAuth; `null` if config is unreadable. */
export async function entraEnabled(
  request: APIRequestContext,
): Promise<boolean | null> {
  try {
    const res = await request.get(`${gatewayURL}/api/auth/config`, {
      timeout: 5_000,
    });
    if (!res.ok()) return null;
    const body = (await res.json()) as { enabled?: boolean };
    return Boolean(body.enabled);
  } catch {
    return null;
  }
}

/**
 * Staff endpoints without a browser token:
 * Entra → 401/403. DevAuth → 200 (elevated) or 401/403 (reader).
 */
export async function expectStaffAnonymousOutcome(
  request: APIRequestContext,
  url: string,
  headers?: Record<string, string>,
) {
  const entra = await entraEnabled(request);
  const res = await request.get(url, { timeout: 15_000, headers });
  if (entra) {
    expect([401, 403]).toContain(res.status());
  } else {
    expect([200, 401, 403, 404]).toContain(res.status());
  }
  return res;
}

export function catalogUnavailableHeading(page: Page) {
  return page.getByRole("heading", {
    name: /Katalóg kníh nedostupný|API brána neodpovedá|Služba dočasne mimo|Autori nedostupní|Žánre a rady nedostupné/i,
  });
}

export async function waitForCatalogOrOffline(
  page: Page,
  heading: RegExp,
  path = "/books",
) {
  await page.goto(path);
  const online = page.getByRole("heading", { name: heading });
  await expect(online.or(catalogUnavailableHeading(page))).toBeVisible({
    timeout: 45_000,
  });
  return online;
}

/** DevAuth: open login, wait until the local staff session is active. Entra returns false. */
export async function loginAsDevStaff(page: Page): Promise<boolean> {
  await page.goto("/login?next=/admin");
  await expect(page.locator("#login-panel-heading")).toBeVisible({
    timeout: 45_000,
  });

  if (await page.getByRole("heading", { name: /^Prihlás sa/i }).isVisible()) {
    return false;
  }

  const signedIn = page.getByText("Prihlásený", { exact: true });
  const devButton = page.getByRole("button", {
    name: /vývojový administrátor/i,
  });
  if (!(await signedIn.isVisible()) && (await devButton.isVisible())) {
    await devButton.click();
  }

  try {
    await expect(signedIn).toBeVisible({ timeout: 20_000 });
    return true;
  } catch {
    return false;
  }
}
