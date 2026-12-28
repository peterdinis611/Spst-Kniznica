import { describe, expect, it } from "vitest";
import {
  buildEmailPreviewDocument,
  emailHref,
  isSafeEmailHtml,
  paintLetter,
  paintSafeLetter,
  sanitizeEmailHtml,
} from "@/lib/admin/email-html";

describe("email html", () => {
  it("allows a colored paragraph and a token link", () => {
    const html =
      '<p style="color:#8c3a2f">Ahoj {{BorrowerName}}</p><a href="{{CatalogUrl}}">Katalóg</a>';
    expect(isSafeEmailHtml(html)).toBe(true);
    expect(
      paintLetter(html, {
        BorrowerName: "Eva",
        CatalogUrl: "https://kniznica.skola.sk/books",
      }),
    ).toContain("Eva");
  });

  it("rejects oversized html before scanning", () => {
    expect(isSafeEmailHtml(`<p>${"x".repeat(100_001)}</p>`)).toBe(false);
  });

  it("rejects script and javascript links", () => {
    expect(isSafeEmailHtml("<p>ok</p><script>alert(1)</script>")).toBe(false);
    expect(emailHref("javascript:alert(1)")).toBeNull();
    expect(emailHref("{{CatalogUrl}}")).toBe("{{CatalogUrl}}");
    expect(emailHref("https://kniznica.skola.sk/books")).toBe(
      "https://kniznica.skola.sk/books",
    );
  });

  it("strips script tags via DOMPurify while keeping safe markup", () => {
    const cleaned = sanitizeEmailHtml(
      '<p>Ahoj</p><script>alert(1)</script><a href="{{CatalogUrl}}">Katalóg</a>',
    );
    expect(cleaned).toContain("<p>Ahoj</p>");
    expect(cleaned).not.toContain("<script");
    expect(cleaned).toContain('href="{{CatalogUrl}}"');
  });

  it("builds a sanitized preview document with painted tokens", () => {
    const body = paintSafeLetter(
      '<p>Ahoj {{BorrowerName}}</p><a href="{{CatalogUrl}}">x</a>',
      {
        BorrowerName: "Eva",
        CatalogUrl: "https://kniznica.skola.sk/books",
      },
    );
    const doc = buildEmailPreviewDocument(body);
    expect(doc).toContain("Eva");
    expect(doc).toContain("https://kniznica.skola.sk/books");
    expect(doc).not.toContain("<script");
  });
});
