import { describe, expect, it } from "vitest";
import {
  AUTOMATION_WARNING,
  USAGE_RULES_PATH,
  usageForbidden,
} from "@/lib/content/usage-rules";

describe("usage rules", () => {
  it("warns that bots and scraping can restrict access", () => {
    expect(USAGE_RULES_PATH).toBe("/usage-rules");
    expect(AUTOMATION_WARNING).toMatch(/boty a scraping/i);
    expect(AUTOMATION_WARNING).toMatch(/obmedzením alebo zablokovaním prístupu/i);
  });

  it("forbids catalog scraping and reader-data collection", () => {
    const titles = usageForbidden.map((item) => item.title).join(" ");
    expect(titles).toMatch(/scraping/i);
    expect(titles).toMatch(/Údaje iných ľudí/);
  });
});
