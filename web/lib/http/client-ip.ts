import net from "node:net";

/**
 * Caddy (or another trusted reverse proxy) appends the connecting client as the
 * last X-Forwarded-For hop. Earlier hops are client-controlled and must not be
 * used for rate limits.
 */
export function clientIpFromTrustedProxy(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const last = hops[hops.length - 1];
    if (last && net.isIP(last) !== 0) return last;
  }
  const realIp = request.headers.get("x-real-ip")?.trim() ?? "";
  if (realIp && net.isIP(realIp) !== 0) return realIp;
  return "unknown";
}
