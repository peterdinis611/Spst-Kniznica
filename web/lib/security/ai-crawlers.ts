/**
 * Known AI training / assistant crawlers. Search engines (Googlebot, Bingbot)
 * stay allowed so the public catalog remains findable.
 *
 * User-Agent checks are advisory: determined clients can spoof a browser UA.
 */
const BLOCKED_AI_UA =
  /GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai|Anthropic|PerplexityBot|Perplexity-User|Google-Extended|GoogleOther|Bytespider|ByteDance|CCBot|cohere-ai|cohere-training-data-crawler|meta-externalagent|meta-externalfetcher|FacebookBot|Applebot-Extended|Amazonbot|YouBot|Diffbot|ImagesiftBot|omgili|Timpibot|Webzio-Extended|PetalBot|SemrushBot-OCOB|AI2Bot|Ai2Bot-Dolma|Kangaroobot|PanguBot|iaskspider|TikTokSpider|DuckAssistBot|MistralAI-User|NovaAct|DeepSeek|xAI-SearchBot|GrokBot/i;

export const AI_CRAWLER_ROBOTS_AGENTS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-User",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "GoogleOther",
  "Bytespider",
  "CCBot",
  "cohere-ai",
  "meta-externalagent",
  "meta-externalfetcher",
  "FacebookBot",
  "Applebot-Extended",
  "Amazonbot",
  "YouBot",
  "Diffbot",
  "ImagesiftBot",
  "Timpibot",
  "Webzio-Extended",
  "PetalBot",
  "AI2Bot",
  "DuckAssistBot",
  "MistralAI-User",
  "DeepSeek",
] as const;

export function isBlockedAiCrawler(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return BLOCKED_AI_UA.test(userAgent);
}

export const AI_CRAWLER_FORBIDDEN_BODY =
  "Automatické sťahovanie a klonovanie SPST Knižnice je zakázané. Pravidlá: /usage-rules\n";
