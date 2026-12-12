import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session-constants";
import { resolveSessionIdentity } from "@/lib/auth/session-guard";

vi.mock("@/lib/auth/session-seal", () => ({
  unsealAccessToken: vi.fn(),
}));

import { unsealAccessToken } from "@/lib/auth/session-seal";

function reqWithCookie(value: string | undefined) {
  return {
    cookies: {
      get(name: string) {
        if (!value || name !== SESSION_COOKIE) return undefined;
        return { value };
      },
    },
  } as unknown as NextRequest;
}

describe("resolveSessionIdentity", () => {
  afterEach(() => {
    vi.mocked(unsealAccessToken).mockReset();
    vi.unstubAllGlobals();
    delete process.env.GATEWAY_URL;
  });

  it("returns null without cookie", async () => {
    await expect(resolveSessionIdentity(reqWithCookie(undefined))).resolves.toBeNull();
    expect(unsealAccessToken).not.toHaveBeenCalled();
  });

  it("returns null for invalid seal", async () => {
    vi.mocked(unsealAccessToken).mockResolvedValue(null);
    await expect(
      resolveSessionIdentity(reqWithCookie("not-a-seal")),
    ).resolves.toBeNull();
  });

  it("treats DevAuth placeholder as staff outside production", async () => {
    vi.mocked(unsealAccessToken).mockResolvedValue("dev-local-session");
    const identity = await resolveSessionIdentity(reqWithCookie("sealed-dev"));
    expect(identity).toEqual({
      authenticated: true,
      isStaff: true,
      isAdmin: true,
    });
  });

  it("loads identity from gateway /api/auth/me and caches", async () => {
    process.env.GATEWAY_URL = "http://gateway.test";
    vi.mocked(unsealAccessToken).mockResolvedValue("entra-access-token");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          isAuthenticated: true,
          isStaff: true,
          isAdmin: false,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const cookie = `sealed-me-${Date.now()}`;
    const first = await resolveSessionIdentity(reqWithCookie(cookie));
    const second = await resolveSessionIdentity(reqWithCookie(cookie));

    expect(first).toEqual({
      authenticated: true,
      isStaff: true,
      isAdmin: false,
    });
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://gateway.test/api/auth/me",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer entra-access-token",
        }),
      }),
    );
  });

  it("returns null when gateway rejects the token", async () => {
    vi.mocked(unsealAccessToken).mockResolvedValue("bad-token");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("nope", { status: 401 })),
    );
    await expect(
      resolveSessionIdentity(reqWithCookie(`sealed-bad-${Date.now()}`)),
    ).resolves.toBeNull();
  });
});
