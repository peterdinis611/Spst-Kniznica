import { describe, expect, it } from "vitest";
import {
  AI_CRAWLER_ROBOTS_AGENTS,
  isBlockedAiCrawler,
} from "@/lib/security/ai-crawlers";

describe("isBlockedAiCrawler", () => {
  it("blocks known training and assistant crawlers", () => {
    expect(isBlockedAiCrawler("Mozilla/5.0 GPTBot/1.0")).toBe(true);
    expect(isBlockedAiCrawler("ClaudeBot/1.0")).toBe(true);
    expect(isBlockedAiCrawler("Mozilla/5.0 (compatible; Google-Extended)")).toBe(
      true,
    );
    expect(isBlockedAiCrawler("CCBot/2.0")).toBe(true);
  });

  it("allows browsers and classic search engines", () => {
    expect(
      isBlockedAiCrawler(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0",
      ),
    ).toBe(false);
    expect(
      isBlockedAiCrawler(
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      ),
    ).toBe(false);
    expect(
      isBlockedAiCrawler(
        "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      ),
    ).toBe(false);
    expect(isBlockedAiCrawler(null)).toBe(false);
  });

  it("lists robots agents for the same crawler set", () => {
    expect(AI_CRAWLER_ROBOTS_AGENTS).toContain("GPTBot");
    expect(AI_CRAWLER_ROBOTS_AGENTS).toContain("ClaudeBot");
    expect(AI_CRAWLER_ROBOTS_AGENTS).not.toContain("Googlebot");
  });
});
