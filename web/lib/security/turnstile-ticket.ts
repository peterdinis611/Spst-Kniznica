const TICKET_TTL_SECONDS = 10 * 60;

export const TURNSTILE_TICKET_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-spst_ts" : "spst_ts";

function ticketSecret(): string {
  const fromEnv = process.env.SPST_SESSION_SECRET?.trim() || "";
  if (fromEnv.length >= 32) return fromEnv;
  if (process.env.NODE_ENV !== "production") {
    return "spst-dev-session-secret-min-32-chars!!";
  }
  throw new Error("SPST_SESSION_SECRET must be set (≥32 chars) in production");
}

async function hmacHex(value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(ticketSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(sig), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

export async function mintTurnstileTicket(): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + TICKET_TTL_SECONDS;
  const payload = String(exp);
  return `${payload}.${await hmacHex(payload)}`;
}

export async function verifyTurnstileTicket(
  raw: string | null | undefined,
): Promise<boolean> {
  const value = raw?.trim();
  if (!value) return false;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return false;
  const payload = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  const exp = Number(payload);
  if (!Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = await hmacHex(payload);
  return timingSafeEqual(sig, expected);
}

export function turnstileTicketCookieOptions() {
  const secure = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure,
    sameSite: "strict" as const,
    path: "/",
    maxAge: TICKET_TTL_SECONDS,
  };
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) {
      return decodeURIComponent(trimmed.slice(name.length + 1));
    }
  }
  return null;
}
