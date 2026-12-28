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
  return {
    url: "http://localhost:3000/api/ops/analytics",
    method: "POST",
    headers: {
      get(name: string) {
        return map.get(name.toLowerCase()) ?? null;
      },
    },
    arrayBuffer: async () => {
      const bodyBytes = new TextEncoder().encode(init?.body ?? "{}");
      return bodyBytes.buffer.slice(
        bodyBytes.byteOffset,
        bodyBytes.byteOffset + bodyBytes.byteLength,
      );
    },
    json: async () => JSON.parse(init?.body ?? "{}"),
  } as Request;
}

describe("POST /api/ops/analytics", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("rejects cross-origin posts", async () => {
    const { POST } = await import("@/app/api/ops/analytics/route");
    const res = await POST(
      fakeRequest({
        headers: {
          host: "localhost:3000",
          origin: "https://evil.example",
          "sec-fetch-site": "cross-site",
        },
        body: JSON.stringify({ path: "/books" }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("forwards a sanitized same-origin page view", async () => {
    const { POST } = await import("@/app/api/ops/analytics/route");
    const res = await POST(
      fakeRequest({
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "sec-fetch-site": "same-origin",
          "user-agent": "vitest",
        },
        body: JSON.stringify({ path: "/books", query: "fyzika" }),
      }),
    );

    expect(res.status).toBe(204);
    expect(fetch).toHaveBeenCalledWith(
      "http://127.0.0.1:5211/api/internal/admin/analytics",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "X-Internal-Api-Key": "spst-dev-internal-key-change-me",
        }),
      }),
    );
  });

  it("drops admin paths without forwarding", async () => {
    const { POST } = await import("@/app/api/ops/analytics/route");
    const res = await POST(
      fakeRequest({
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify({ path: "/admin" }),
      }),
    );
    expect(res.status).toBe(204);
    expect(fetch).not.toHaveBeenCalled();
  });
});
