import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("GET /api/geocode", () => {
  const originalEnv = process.env.NODE_ENV;
  const originalQuery = process.env.NEXT_PUBLIC_LIBRARY_GEOCODE_QUERY;
  const originalAddress = process.env.NEXT_PUBLIC_LIBRARY_ADDRESS;

  beforeEach(() => {
    vi.resetModules();
    process.env.NEXT_PUBLIC_LIBRARY_GEOCODE_QUERY =
      "Stredná priemyselná škola technická Bardejov";
    delete process.env.NEXT_PUBLIC_LIBRARY_ADDRESS;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.stubEnv("NODE_ENV", originalEnv ?? "test");
    if (originalQuery === undefined) delete process.env.NEXT_PUBLIC_LIBRARY_GEOCODE_QUERY;
    else process.env.NEXT_PUBLIC_LIBRARY_GEOCODE_QUERY = originalQuery;
    if (originalAddress === undefined) delete process.env.NEXT_PUBLIC_LIBRARY_ADDRESS;
    else process.env.NEXT_PUBLIC_LIBRARY_ADDRESS = originalAddress;
  });

  async function loadGet() {
    const mod = await import("@/app/api/geocode/route");
    return mod.GET;
  }

  it("returns Nominatim hit in development with custom q", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              lat: "49.29",
              lon: "21.27",
              display_name: "Bardejov",
            },
          ]),
          { status: 200 },
        ),
      ),
    );

    const GET = await loadGet();
    const res = await GET(
      new Request("http://localhost/api/geocode?q=Bardejov"),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { query: string; lat: number };
    expect(body.query).toBe("Bardejov");
    expect(body.lat).toBeCloseTo(49.29);
  });

  it("ignores arbitrary q in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          { lat: "49.29", lon: "21.27", display_name: "School" },
        ]),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const GET = await loadGet();
    await GET(new Request("http://localhost/api/geocode?q=evil+query"));
    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain(encodeURIComponent(
      "Stredná priemyselná škola technická Bardejov",
    ));
    expect(calledUrl).not.toContain("evil");
  });

  it("returns 404 when Nominatim has no hits", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify([]), { status: 200 }),
      ),
    );
    const GET = await loadGet();
    const res = await GET(new Request("http://localhost/api/geocode"));
    expect(res.status).toBe(404);
  });

  it("rate-limits repeated requests from the same IP", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            { lat: "1", lon: "2", display_name: "x" },
          ]),
          { status: 200 },
        ),
      ),
    );

    // Fresh module = fresh in-memory rate map
    vi.resetModules();
    const GET = await loadGet();
    const headers = { "x-forwarded-for": "203.0.113.50" };

    let lastStatus = 200;
    for (let i = 0; i < 25; i++) {
      const res = await GET(
        new Request("http://localhost/api/geocode", { headers }),
      );
      lastStatus = res.status;
      if (lastStatus === 429) break;
    }
    expect(lastStatus).toBe(429);
  });

  it("rate-limits by the last X-Forwarded-For hop, not a spoofed first hop", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(
        async () =>
          new Response(
            JSON.stringify([{ lat: "1", lon: "2", display_name: "x" }]),
            { status: 200 },
          ),
      ),
    );

    vi.resetModules();
    const GET = await loadGet();

    for (let i = 0; i < 20; i++) {
      const res = await GET(
        new Request("http://localhost/api/geocode", {
          headers: {
            "x-forwarded-for": `198.51.100.${i}, 203.0.113.77`,
          },
        }),
      );
      expect(res.status).toBe(200);
    }

    const limited = await GET(
      new Request("http://localhost/api/geocode", {
        headers: { "x-forwarded-for": "192.0.2.9, 203.0.113.77" },
      }),
    );
    expect(limited.status).toBe(429);
  });
});
