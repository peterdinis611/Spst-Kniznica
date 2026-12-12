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
function fakeRequest(headers: Record<string, string | undefined>): Request {
  const map = new Map(
    Object.entries(headers)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k.toLowerCase(), v as string]),
  );
  return {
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
});

describe("isSameOriginRequest", () => {
  const original = process.env.NODE_ENV;

  afterEach(() => {
    vi.stubEnv("NODE_ENV", original ?? "test");
  });

  it("allows missing Origin outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(isSameOriginRequest(fakeRequest({ host: "localhost:3000" }))).toBe(
      true,
    );
  });

  it("rejects missing Origin in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isSameOriginRequest(fakeRequest({ host: "kniznica.test" }))).toBe(
      false,
    );
  });

  it("accepts matching Origin host", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(
      isSameOriginRequest(
        fakeRequest({
          host: "kniznica.test",
          origin: "https://kniznica.test",
        }),
      ),
    ).toBe(true);
  });

  it("rejects mismatched Origin", () => {
    vi.stubEnv("NODE_ENV", "production");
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
