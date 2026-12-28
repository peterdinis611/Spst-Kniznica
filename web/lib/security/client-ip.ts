import net from "node:net";

/**
 * Caddy (or another trusted reverse proxy) appends the connecting client as the
 * last X-Forwarded-For hop. Earlier hops are client-controlled and must not be
 * used for rate limits or upstream identity.
 *
 * Forwarded headers are honoured only when TRUST_PROXY_HEADERS is enabled.
 * Production defaults to off so a public :3000 cannot pick its own rate-limit IP.
 * `./scripts/start-all.sh --production` and deploy/env.production.example turn it on
 * because Caddy is then the only public hop.
 */
export function trustProxyHeaders(): boolean {
  const flag = process.env.TRUST_PROXY_HEADERS?.trim().toLowerCase() ?? "";
  if (flag === "1" || flag === "true" || flag === "yes") return true;
  if (flag === "0" || flag === "false" || flag === "no") return false;
  return process.env.NODE_ENV !== "production";
}

export function clientIpFromRequest(request: Request): string {
  if (!trustProxyHeaders()) return "unknown";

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
