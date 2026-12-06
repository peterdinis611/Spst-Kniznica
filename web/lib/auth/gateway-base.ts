/**
 * Server-side gateway origin. Prefer loopback in production so Next BFF
 * never hairpins through the public Caddy → Next edge.
 */
export function resolveGatewayBase(): string {
  const raw = (
    process.env.GATEWAY_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    "http://127.0.0.1:5200"
  ).replace(/\/$/, "");
  return raw;
}
