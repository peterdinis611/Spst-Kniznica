import { describe, expect, it } from "vitest";
import {
  AI_INGEST_GONE_BODY,
  aiIngestGoneResponse,
} from "@/lib/seo/llms-txt";

describe("retired AI ingest", () => {
  it("returns 410 with noai and TDM reservation", async () => {
    const res = aiIngestGoneResponse();
    expect(res.status).toBe(410);
    expect(res.headers.get("content-type") ?? "").toMatch(/text\/plain/);
    expect(res.headers.get("x-robots-tag") ?? "").toMatch(/noai/i);
    expect(res.headers.get("tdm-reservation")).toBe("1");
    expect(await res.text()).toBe(AI_INGEST_GONE_BODY);
  });
});
