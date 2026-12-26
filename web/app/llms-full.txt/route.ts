import { recordDiscoveryFromRequest } from "@/lib/seo/discovery-monitor";
import { aiIngestGoneResponse } from "@/lib/seo/llms-txt";

export function GET(request: Request) {
  recordDiscoveryFromRequest(request, "llms-full.txt", 410);
  return aiIngestGoneResponse();
}
