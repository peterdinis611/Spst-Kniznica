import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEV_SESSION_PLACEHOLDER } from "@/lib/auth/session-constants";

const revalidateTag = vi.fn();

vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => revalidateTag(...args),
}));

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
    revalidateTag.mockReset();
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

  it("forbids staff paths when the session is a student", async () => {
    const { sealAccessToken } = await import("@/lib/auth/session-seal");
    const { SESSION_COOKIE: cookieName } = await import(
      "@/lib/auth/session-constants"
    );
    const sealed = await sealAccessToken("student-access-token");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            isAuthenticated: true,
            isStaff: false,
            isAdmin: false,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    const { GET } = await loadHandlers();
    const res = await GET(
      fakeRequest("http://localhost/api/bff/api/roles", {
        headers: {
          cookie: `${cookieName}=${encodeURIComponent(sealed)}`,
        },
      }),
      { params: Promise.resolve({ path: ["api", "roles"] }) },
    );
    expect(res.status).toBe(403);
    const body = (await res.json()) as { detail: string };
    expect(body.detail).toMatch(/personál/i);
  });

  it("does not forward a browser Authorization header without a session cookie", async () => {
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
          authorization: "Bearer stolen-browser-token",
        },
      }),
      { params: Promise.resolve({ path: ["api", "books"] }) },
    );

    expect(res.status).toBe(200);
    const headers = upstream.mock.calls[0]?.[1]?.headers as Headers;
    expect(headers.get("Authorization")).toBeNull();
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
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("vary")).toBe("Cookie");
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

  it("revalidates catalog cache tags after a successful book write", async () => {
    const { SESSION_COOKIE: cookieName } = await import(
      "@/lib/auth/session-constants"
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: "ok" }), {
          status: 201,
          headers: { "content-type": "application/json" },
        }),
      ),
    );

    const { POST } = await loadHandlers();
    const res = await POST(
      fakeRequest("http://localhost/api/bff/api/books", {
        method: "POST",
        body: JSON.stringify({ title: "Test" }),
        headers: {
          cookie: `${cookieName}=${DEV_SESSION_PLACEHOLDER}`,
          "content-type": "application/json",
          host: "localhost",
          origin: "http://localhost",
          "sec-fetch-site": "same-origin",
        },
      }),
      { params: Promise.resolve({ path: ["api", "books"] }) },
    );

    expect(res.status).toBe(201);
    expect(revalidateTag).toHaveBeenCalledWith("catalog", { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith("books", { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith("sitemap", { expire: 0 });
  });
});
