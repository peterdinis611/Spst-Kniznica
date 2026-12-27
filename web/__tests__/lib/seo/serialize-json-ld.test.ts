import { describe, expect, it } from "vitest";
import {
  serializeJsonLd,
  toSafariSafeJsonLd,
} from "@/lib/seo/serialize-json-ld";

describe("serializeJsonLd", () => {
  it("escapes script-breakout characters", () => {
    const payload = {
      name: "</script><script>alert(1)</script>",
      note: "a & b > c",
    };

    const html = serializeJsonLd(payload);

    expect(html).not.toContain("</script>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("\\u003c");
    expect(html).toContain("\\u003e");
    expect(html).toContain("\\u0026");
    expect(JSON.parse(html)).toEqual(payload);
  });

  it("escapes U+2028 / U+2029 line separators", () => {
    const payload = { t: "line\u2028break\u2029" };
    const html = serializeJsonLd(payload);
    expect(html).toContain("\\u2028");
    expect(html).toContain("\\u2029");
    expect(JSON.parse(html)).toEqual(payload);
  });

  it("wraps a top-level JSON-LD array as a Safari-safe @graph object", () => {
    const html = serializeJsonLd([
      {
        "@context": "https://schema.org",
        "@type": "Library",
        name: "SPST",
      },
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "SPST",
      },
    ]);

    const parsed = JSON.parse(html) as {
      "@context": string;
      "@graph": Array<Record<string, unknown>>;
    };

    expect(Array.isArray(parsed)).toBe(false);
    expect(parsed["@context"]).toBe("https://schema.org");
    expect(parsed["@graph"]).toEqual([
      { "@type": "Library", name: "SPST" },
      { "@type": "WebSite", name: "SPST" },
    ]);
  });
});

describe("toSafariSafeJsonLd", () => {
  it("leaves a single JSON-LD object unchanged", () => {
    const payload = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
    };
    expect(toSafariSafeJsonLd(payload)).toBe(payload);
  });
});
