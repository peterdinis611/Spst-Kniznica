import net from "node:net";

/**
 * Caddy (or another trusted reverse proxy) appends the connecting client as the
 * last X-Forwarded-For hop. Earlier hops are client-controlled and must not be
 * used for rate limits or upstream identity.
 */
export function clientIpFromRequest(request: Request): string {
  const lastHop = lastForwardedIp(request.headers.get("x-forwarded-for"));
  if (lastHop) return lastHop;

  const realIp = request.headers.get("x-real-ip")?.trim() ?? "";
  if (realIp && net.isIP(realIp) !== 0) return realIp;

  return "unknown";
}

export function lastForwardedIp(forwarded: string | null): string | null {
  if (!forwarded) return null;
  const hops = forwarded
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const last = hops[hops.length - 1];
  if (!last || net.isIP(last) === 0) return null;
  return last;
}
