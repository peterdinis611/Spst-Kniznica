import { describe, expect, it } from "vitest";
import { readCappedJson, readCappedText } from "@/lib/http/read-capped-body";

describe("readCappedBody", () => {
  it("rejects a body that exceeds the cap even without Content-Length", async () => {
    const request = new Request("http://localhost/api/ops/support-tickets", {
      method: "POST",
      body: "x".repeat(20),
    });
    request.headers.delete("content-length");
    await expect(readCappedText(request, 8)).resolves.toBeNull();
  });

  it("parses JSON within the cap", async () => {
    const request = new Request("http://localhost/api/ops/support-tickets", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ok: true }),
    });
    await expect(readCappedJson(request, 1024)).resolves.toEqual({ ok: true });
  });
});
