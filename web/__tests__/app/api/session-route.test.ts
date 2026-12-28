import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEV_SESSION_PLACEHOLDER } from "@/lib/auth/session-constants";

function fakeRequest(
  init?: {
    method?: string;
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
    url: "http://localhost/api/auth/session",
    method: init?.method ?? "POST",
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

describe("session route", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.SPST_SESSION_SECRET = "test-session-secret-at-least-32chars";
    process.env.GATEWAY_URL = "http://gateway.test";
    process.env.TURNSTILE_ENABLED = "false";
    delete process.env.TURNSTILE_SECRET_KEY;
    vi.stubEnv("NODE_ENV", "development");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    delete process.env.GATEWAY_URL;
  });

  it("rejects a token the gateway does not accept", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("nope", { status: 401 })),
    );
    const { POST } = await import("@/app/api/auth/session/route");
    const res = await POST(
      fakeRequest({
        headers: {
          host: "localhost",
          origin: "http://localhost",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify({ accessToken: "forged-token" }),
      }),
    );
    expect(res.status).toBe(401);
  });

  it("mints a cookie for the DevAuth placeholder outside production", async () => {
    const { POST } = await import("@/app/api/auth/session/route");
    const res = await POST(
      fakeRequest({
        headers: {
          host: "localhost",
          origin: "http://localhost",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify({ accessToken: DEV_SESSION_PLACEHOLDER }),
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("requires a Turnstile ticket on first mint when enforcement is on", async () => {
    process.env.TURNSTILE_ENABLED = "true";
    process.env.TURNSTILE_SECRET_KEY = "test-turnstile-secret";
    const { POST } = await import("@/app/api/auth/session/route");
    const res = await POST(
      fakeRequest({
        headers: {
          host: "localhost",
          origin: "http://localhost",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify({ accessToken: DEV_SESSION_PLACEHOLDER }),
      }),
    );
    expect(res.status).toBe(403);
  });
});
