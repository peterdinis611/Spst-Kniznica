import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEV_SESSION_PLACEHOLDER } from "@/lib/auth/session-constants";

/** Fetch forbids Cookie / Sec-Fetch-* on Request — use a header bag instead. */
function fakeRequest(
  url: string,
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
  const bodyBytes = new TextEncoder().encode(init?.body ?? "");
  return {
    url,
    method: init?.method ?? "GET",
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
  } as Request;
}

describe("BFF route", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.GATEWAY_URL = "http://gateway.test";
    process.env.SPST_SESSION_SECRET = "test-session-secret-at-least-32chars";
    vi.stubEnv("NODE_ENV", "development");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    delete process.env.GATEWAY_URL;
  });

  async function loadHandlers() {
    return import("@/app/api/bff/[...path]/route");
  }

  it("forbids paths outside the allowlist", async () => {
    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/secrets"),
      { params: Promise.resolve({ path: ["api", "secrets"] }) },
    );
    expect(res.status).toBe(403);
  });

  it("requires session for staff-only prefixes", async () => {
    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/roles"),
      { params: Promise.resolve({ path: ["api", "roles"] }) },
    );
    expect(res.status).toBe(401);
  });

  it("requires session for staff book lookup", async () => {
    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/books/lookup/exist?q=1984"),
      {
        params: Promise.resolve({
          path: ["api", "books", "lookup", "exist"],
        }),
      },
    );
    expect(res.status).toBe(401);
  });

  it("requires staff role, not merely any session", async () => {
    const { sealAccessToken } = await import("@/lib/auth/session-seal");
    const { SESSION_COOKIE: cookieName } = await import(
      "@/lib/auth/session-constants"
    );
    const sealed = await sealAccessToken("student-access-token");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/api/auth/me")) {
          return new Response(
            JSON.stringify({
              isAuthenticated: true,
              isStaff: false,
              isAdmin: false,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response("{}", { status: 200 });
      }),
    );

    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/roles", {
        headers: { cookie: `${cookieName}=${sealed}` },
      }),
      { params: Promise.resolve({ path: ["api", "roles"] }) },
    );
    expect(res.status).toBe(403);
  });

  it("requires staff session for relations summary", async () => {
    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/relations/summary"),
      { params: Promise.resolve({ path: ["api", "relations", "summary"] }) },
    );
    expect(res.status).toBe(401);
  });

  it("ignores browser Authorization when the session cookie is missing", async () => {
    const upstream = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", upstream);

    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/books", {
        headers: {
          authorization: "Bearer stolen-browser-token",
          accept: "application/json",
        },
      }),
      { params: Promise.resolve({ path: ["api", "books"] }) },
    );

    expect(res.status).toBe(200);
    const headers = upstream.mock.calls[0]?.[1]?.headers as Headers;
    expect(headers.get("Authorization")).toBeNull();
  });

  it("does not accept Authorization as a staff-path credential", async () => {
    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/roles", {
        headers: { authorization: "Bearer staff-looking-token" },
      }),
      { params: Promise.resolve({ path: ["api", "roles"] }) },
    );
    expect(res.status).toBe(401);
  });

  it("keeps public catalog summaries open without a session", async () => {
    const upstream = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", upstream);

    const { POST } = await loadHandlers();
    const res = await POST(
      fakeRequest("http://localhost/api/bff/api/books/summaries", {
        method: "POST",
        body: JSON.stringify({ ids: [] }),
        headers: {
          "content-type": "application/json",
          host: "localhost",
          origin: "http://localhost",
          "sec-fetch-site": "same-origin",
        },
      }),
      { params: Promise.resolve({ path: ["api", "books", "summaries"] }) },
    );
    expect(res.status).toBe(200);
  });

  it("rejects CSRF-unsafe mutations in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    process.env.GATEWAY_URL = "http://gateway.test";
    const { POST } = await loadHandlers();
    const res = await POST(
      fakeRequest("http://localhost/api/bff/api/books", {
        method: "POST",
        body: "{}",
        headers: { "content-type": "application/json" },
      }),
      { params: Promise.resolve({ path: ["api", "books"] }) },
    );
    expect(res.status).toBe(403);
  });

  it("forwards sealed session as Bearer to the gateway", async () => {
    const { SESSION_COOKIE: cookieName } = await import(
      "@/lib/auth/session-constants"
    );
    const upstream = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", upstream);

    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/books", {
        headers: {
          cookie: `${cookieName}=${DEV_SESSION_PLACEHOLDER}`,
          accept: "application/json",
        },
      }),
      { params: Promise.resolve({ path: ["api", "books"] }) },
    );

    expect(res.status).toBe(200);
    expect(upstream).toHaveBeenCalledWith(
      "http://gateway.test/api/books",
      expect.objectContaining({
        method: "GET",
        headers: expect.any(Headers),
      }),
    );
    const headers = upstream.mock.calls[0]?.[1]?.headers as Headers;
    expect(headers.get("Authorization")).toBe(
      `Bearer ${DEV_SESSION_PLACEHOLDER}`,
    );
    expect(headers.get("x-forwarded-for")).toBeNull();
  });

  it("forwards a staff session on staff-only prefixes", async () => {
    const { SESSION_COOKIE: cookieName } = await import(
      "@/lib/auth/session-constants"
    );
    const upstream = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", upstream);

    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/roles", {
        headers: {
          cookie: `${cookieName}=${DEV_SESSION_PLACEHOLDER}`,
          accept: "application/json",
        },
      }),
      { params: Promise.resolve({ path: ["api", "roles"] }) },
    );
    expect(res.status).toBe(200);
  });

  it("forwards only the last X-Forwarded-For hop to the gateway", async () => {
    const upstream = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", upstream);

    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/books", {
        headers: {
          accept: "application/json",
          "x-forwarded-for": "198.51.100.9, 203.0.113.50",
        },
      }),
      { params: Promise.resolve({ path: ["api", "books"] }) },
    );

    expect(res.status).toBe(200);
    const headers = upstream.mock.calls[0]?.[1]?.headers as Headers;
    expect(headers.get("x-forwarded-for")).toBe("203.0.113.50");
  });

  it("drops a forwarded chain whose last hop is not an IP", async () => {
    const upstream = vi.fn().mockResolvedValue(
      new Response("{}", {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", upstream);

    const { GET } = await loadHandlers();
    await GET(
      fakeRequest("http://localhost/api/bff/api/books", {
        headers: {
          "x-forwarded-for": "203.0.113.50, not-an-ip",
        },
      }),
      { params: Promise.resolve({ path: ["api", "books"] }) },
    );

    const headers = upstream.mock.calls[0]?.[1]?.headers as Headers;
    expect(headers.get("x-forwarded-for")).toBeNull();
  });
});
