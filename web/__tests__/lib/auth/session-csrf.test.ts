import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearSessionCookies,
  isSameOriginRequest,
  isSameSiteFetch,
  sessionCookieOptions,
} from "@/lib/auth/session";
import {
  LEGACY_SESSION_COOKIE,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth/session-constants";

/** Fetch forbids setting Sec-Fetch-* on Request — use a header bag instead. */
function fakeRequest(
  headers: Record<string, string | undefined>,
  url = "http://localhost:3000/api/auth/session",
): Request {
  const map = new Map(
    Object.entries(headers)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k.toLowerCase(), v as string]),
  );
  return {
    url,
    headers: {
      get(name: string) {
        return map.get(name.toLowerCase()) ?? null;
      },
    },
  } as Request;
}

describe("sessionCookieOptions", () => {
  it("uses HttpOnly + SameSite=strict", () => {
    const opts = sessionCookieOptions();
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe("strict");
    expect(opts.path).toBe("/");
    expect(opts.maxAge).toBe(SESSION_MAX_AGE_SECONDS);
  });

  it("sets Secure on HTTPS even outside production NODE_ENV", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(
      sessionCookieOptions(
        SESSION_MAX_AGE_SECONDS,
        fakeRequest({}, "https://kniznica.test/login"),
      ).secure,
    ).toBe(true);
    expect(
      sessionCookieOptions(
        SESSION_MAX_AGE_SECONDS,
        fakeRequest({ "x-forwarded-proto": "https" }),
      ).secure,
    ).toBe(true);
    vi.unstubAllEnvs();
  });
});

describe("isSameOriginRequest", () => {
  it("rejects missing Origin and Referer in every environment", () => {
    expect(isSameOriginRequest(fakeRequest({ host: "localhost:3000" }))).toBe(
      false,
    );
  });

  it("accepts matching Origin host", () => {
    expect(
      isSameOriginRequest(
        fakeRequest({
          host: "kniznica.test",
          origin: "https://kniznica.test",
        }),
      ),
    ).toBe(true);
  });

  it("accepts matching Referer when Origin is absent", () => {
    expect(
      isSameOriginRequest(
        fakeRequest({
          host: "localhost:3000",
          referer: "http://localhost:3000/admin",
        }),
      ),
    ).toBe(true);
  });

  it("rejects mismatched Origin", () => {
    expect(
      isSameOriginRequest(
        fakeRequest({
          host: "kniznica.test",
          origin: "https://evil.test",
        }),
      ),
    ).toBe(false);
  });
});

describe("isSameSiteFetch", () => {
  const original = process.env.NODE_ENV;

  afterEach(() => {
    vi.stubEnv("NODE_ENV", original ?? "test");
  });

  it("requires Sec-Fetch-Site in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isSameSiteFetch(fakeRequest({}))).toBe(false);
  });

  it("allows same-origin and same-site", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(
      isSameSiteFetch(fakeRequest({ "sec-fetch-site": "same-origin" })),
    ).toBe(true);
    expect(
      isSameSiteFetch(fakeRequest({ "sec-fetch-site": "same-site" })),
    ).toBe(true);
  });

  it("rejects cross-site", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(
      isSameSiteFetch(fakeRequest({ "sec-fetch-site": "cross-site" })),
    ).toBe(false);
  });

  it("falls back to Origin when Fetch Metadata is absent outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(
      isSameSiteFetch(
        fakeRequest({
          host: "localhost:3000",
          origin: "http://localhost:3000",
        }),
      ),
    ).toBe(true);
    expect(isSameSiteFetch(fakeRequest({ host: "localhost:3000" }))).toBe(false);
  });
});

describe("clearSessionCookies", () => {
  it("clears current and legacy cookie names", () => {
    const calls: Array<[string, string]> = [];
    clearSessionCookies((name, value) => {
      calls.push([name, value]);
    });
    expect(calls).toEqual([
      [SESSION_COOKIE, ""],
      [LEGACY_SESSION_COOKIE, ""],
    ]);
  });
});
