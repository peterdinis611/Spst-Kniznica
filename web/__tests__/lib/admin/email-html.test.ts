import { describe, expect, it } from "vitest";
import { emailHref, isSafeEmailHtml, paintLetter } from "@/lib/admin/email-html";

describe("email html", () => {
  it("allows a colored paragraph and a token link", () => {
    const html =
      '<p style="color:#8c3a2f">Ahoj {{BorrowerName}}</p><a href="{{CatalogUrl}}">Katalóg</a>';
    expect(isSafeEmailHtml(html)).toBe(true);
    expect(paintLetter(html, { BorrowerName: "Eva", CatalogUrl: "https://kniznica.skola.sk/books" })).toContain(
      "Eva",
    );
  });

  it("rejects script and javascript links", () => {
    expect(isSafeEmailHtml("<p>ok</p><script>alert(1)</script>")).toBe(false);
    expect(emailHref("javascript:alert(1)")).toBeNull();
    expect(emailHref("{{CatalogUrl}}")).toBe("{{CatalogUrl}}");
    expect(emailHref("https://kniznica.skola.sk/books")).toBe("https://kniznica.skola.sk/books");
  });
});
