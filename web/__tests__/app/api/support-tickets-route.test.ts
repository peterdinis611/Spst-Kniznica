import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function fakeRequest(
  init?: {
    headers?: Record<string, string | undefined>;
    body?: string;
  },
): Request {
  const map = new Map(
    Object.entries(init?.headers ?? {})
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k.toLowerCase(), v as string]),
  );
  const bodyBytes = new TextEncoder().encode(init?.body ?? "{}");
  return {
    url: "http://localhost:3000/api/ops/support-tickets",
    method: "POST",
    headers: {
      get(name: string) {
        return map.get(name.toLowerCase()) ?? null;
      },
    },
    arrayBuffer: async () =>
      bodyBytes.buffer.slice(
        bodyBytes.byteOffset,
        bodyBytes.byteOffset + bodyBytes.byteLength,
      ),
    json: async () => JSON.parse(init?.body ?? "{}"),
  } as Request;
}

const validBody = {
  kind: "bug",
  subject: "Katalóg nenačíta výsledky",
  message: "Po zadaní ISBN ostane stránka prázdna.",
  pagePath: "/books",
  reporterName: "Jana Kováčová",
  reporterEmail: "jana@spst.sk",
};

describe("POST /api/ops/support-tickets", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ code: "T-ABC123", status: "open" }, { status: 201 }),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("rejects a body that exceeds the cap without Content-Length", async () => {
    const { POST } = await import("@/app/api/ops/support-tickets/route");
    const res = await POST(
      fakeRequest({
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify({ ...validBody, message: "x".repeat(9_000) }),
      }),
    );
    expect(res.status).toBe(413);
  });

  it("rejects cross-origin posts", async () => {
    const { POST } = await import("@/app/api/ops/support-tickets/route");
    const res = await POST(
      fakeRequest({
        headers: {
          host: "localhost:3000",
          origin: "https://evil.example",
          "sec-fetch-site": "cross-site",
        },
        body: JSON.stringify(validBody),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("forwards a sanitized same-origin ticket", async () => {
    const { POST } = await import("@/app/api/ops/support-tickets/route");
    const res = await POST(
      fakeRequest({
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify(validBody),
      }),
    );

    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toMatchObject({ code: "T-ABC123" });
    expect(fetch).toHaveBeenCalledWith(
      "http://127.0.0.1:5211/api/internal/admin/tickets",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "X-Internal-Api-Key": "spst-dev-internal-key-change-me",
        }),
      }),
    );
  });
});
