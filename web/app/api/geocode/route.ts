import { NextResponse } from "next/server";

type NominatimHit = {
  lat: string;
  lon: string;
  display_name: string;
};

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const MAX_Q_LEN = 160;

const hitsByIp = new Map<string, { count: number; resetAt: number }>();

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function rateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = hitsByIp.get(ip);
  if (!entry || now >= entry.resetAt) {
    hitsByIp.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_PER_WINDOW) return false;
  entry.count += 1;
  return true;
}

function allowedQuery(): string {
  return (
    process.env.NEXT_PUBLIC_LIBRARY_GEOCODE_QUERY?.trim() ||
    process.env.NEXT_PUBLIC_LIBRARY_ADDRESS?.trim() ||
    "Stredná priemyselná škola technická, Bardejov"
  );
}

export async function GET(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(ip)) {
    return NextResponse.json(
      { title: "Too Many Requests", status: 429 },
      {
        status: 429,
        headers: { "Retry-After": "60" },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const configured = allowedQuery();
  const requested = searchParams.get("q")?.trim() || "";

  // Production: never proxy arbitrary Nominatim queries (abuse / SSRF-style).
  // Dev may override `q` for map testing.
  const q =
    process.env.NODE_ENV === "production"
      ? configured
      : (requested || configured).slice(0, MAX_Q_LEN);

  try {
    const url =
      "https://nominatim.openstreetmap.org/search" +
      `?q=${encodeURIComponent(q)}&format=json&limit=1`;

    const upstream = await fetch(url, {
      headers: {
        "User-Agent": "SPST-Kniznica/1.0 (school-library)",
        "Accept-Language": "sk",
      },
      next: { revalidate: 86_400 },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { title: "Geokódovanie zlyhalo", status: upstream.status },
        { status: 502 },
      );
    }

    const hits = (await upstream.json()) as NominatimHit[];
    if (!hits.length) {
      return NextResponse.json(
        { title: "Adresa sa nenašla", status: 404 },
        { status: 404 },
      );
    }

    const hit = hits[0]!;
    const lat = Number(hit.lat);
    const lon = Number(hit.lon);

    return NextResponse.json({
      query: q,
      displayName: hit.display_name,
      lat,
      lon,
      osmEmbedUrl: `https://www.openstreetmap.org/export/embed.html?bbox=${lon - 0.01}%2C${lat - 0.007}%2C${lon + 0.01}%2C${lat + 0.007}&layer=mapnik&marker=${lat}%2C${lon}`,
      osmUrl: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`,
    });
  } catch {
    return NextResponse.json(
      { title: "Geokódovanie nedostupné", status: 502 },
      { status: 502 },
    );
  }
}
