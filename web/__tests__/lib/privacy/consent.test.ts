import { describe, expect, it } from "vitest";
import {
  CONSENT_VERSION,
  parseConsent,
} from "@/lib/privacy/consent";
import { LEGAL_NAV } from "@/lib/content/legal-paths";
import { accessibilityGaps, accessibilitySupports } from "@/lib/content/accessibility";
import { privacySections } from "@/lib/content/privacy";

describe("consent", () => {
  it("rejects missing or outdated consent", () => {
    expect(parseConsent(null)).toBeNull();
    expect(parseConsent("{")).toBeNull();
    expect(
      parseConsent(JSON.stringify({ version: 0, analytics: true, maps: true })),
    ).toBeNull();
  });

  it("keeps an explicit optional choice", () => {
    expect(
      parseConsent(
        JSON.stringify({
          version: CONSENT_VERSION,
          analytics: false,
          maps: true,
          updatedAt: "2026-12-31T00:00:00.000Z",
        }),
      ),
    ).toEqual({
      version: CONSENT_VERSION,
      analytics: false,
      maps: true,
      updatedAt: "2026-12-31T00:00:00.000Z",
    });
  });
});

describe("legal pages", () => {
  it("lists contact, privacy, cookies, accessibility and English", () => {
    expect(LEGAL_NAV.map((item) => item.href)).toEqual([
      "/contact",
      "/privacy",
      "/cookies",
      "/accessibility",
      "/en",
    ]);
  });

  it("documents retention used in production", () => {
    const text = JSON.stringify(privacySections);
    expect(text).toMatch(/90 dní/);
    expect(text).toMatch(/14 dní/);
    expect(text).toMatch(/30 dní/);
    expect(text).toMatch(/365 dní/);
  });

  it("documents blind and deaf catalogue support", () => {
    expect(accessibilitySupports.map((item) => item.title)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/Zrakovo/i),
        expect.stringMatching(/Sluchovo/i),
      ]),
    );
  });

  it("keeps the map limitation honest after the text alternative", () => {
    const mapGap = accessibilityGaps.find((gap) =>
      gap.title.includes("OpenStreetMap"),
    );
    expect(mapGap?.detail).toMatch(/Adresa/);
    expect(mapGap?.detailEn).toMatch(/address/i);
  });
});
