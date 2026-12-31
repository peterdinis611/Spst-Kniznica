import { test, expect } from "@playwright/test";

test.describe("SEO / AI discovery smoke", () => {
  test("sitemap.xml is XML with absolute URLs", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain("<urlset");
    expect(body).toMatch(/https?:\/\/.+\/books/);
    expect(body).toMatch(/https?:\/\/.+\/usage-rules/);
    expect(body).toMatch(/https?:\/\/.+\/privacy/);
    expect(body).toMatch(/https?:\/\/.+\/cookies/);
    expect(body).toMatch(/https?:\/\/.+\/accessibility/);
    expect(body).toMatch(/https?:\/\/.+\/contact/);
    expect(body).toMatch(/https?:\/\/.+\/en/);
    expect(body).toMatch(/https?:\/\/.+\/en\/privacy/);
  });

  test("robots.txt points to sitemap and blocks AI crawlers", async ({
    request,
  }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toMatch(/Sitemap:\s*https?:\/\//i);
    expect(body).toContain("Disallow: /admin");
    expect(body).toContain("Disallow: /429");
    expect(body).toContain("Disallow: /llms.txt");
    expect(body).toMatch(/User-Agent:\s*GPTBot/i);
    expect(body).toMatch(/User-Agent:\s*ClaudeBot/i);
  });

  test("status page exposes noindex metadata", async ({ request }) => {
    const res = await request.get("/429");
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toMatch(/name="robots"[^>]*noindex/i);
    expect(html).toMatch(/429 · Spomaľ na chvíľu/);
    expect(html).toMatch(/rel="canonical"/i);
  });

  test("retired AI ingest endpoints return 410", async ({ request }) => {
    for (const path of [
      "/llms.txt",
      "/llms-full.txt",
      "/overview.md",
      "/books/book-1.md",
    ]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(410);
      expect(res.headers()["x-robots-tag"] ?? "").toMatch(/noai/i);
    }
  });

  test("known AI crawlers are forbidden on catalog pages", async ({
    request,
  }) => {
    const res = await request.get("/books", {
      headers: { "User-Agent": "Mozilla/5.0 GPTBot/1.0" },
    });
    expect(res.status()).toBe(403);
  });

  test("seo-discovery API rejects anonymous", async ({ request }) => {
    const res = await request.get("/api/seo-discovery");
    expect([401, 403]).toContain(res.status());
  });
});
