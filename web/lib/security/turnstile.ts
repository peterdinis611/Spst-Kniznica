export function isTurnstileServerConfigured(): boolean {
  return Boolean(
    process.env.TURNSTILE_SECRET_KEY?.trim() ||
      process.env.Turnstile__SecretKey?.trim(),
  );
}

export function isTurnstileEnforced(): boolean {
  const enabled =
    process.env.TURNSTILE_ENABLED === "1" ||
    process.env.TURNSTILE_ENABLED === "true" ||
    process.env.Turnstile__Enabled === "true" ||
    process.env.Turnstile__Enabled === "1";
  return enabled && isTurnstileServerConfigured();
}

export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteIp?: string | null,
): Promise<boolean> {
  if (!isTurnstileEnforced()) {
    return true;
  }

  const secret =
    process.env.TURNSTILE_SECRET_KEY?.trim() ||
    process.env.Turnstile__SecretKey?.trim();
  if (!secret) return false;
  if (!token?.trim()) return false;

  try {
    const body = new URLSearchParams();
    body.set("secret", secret);
    body.set("response", token.trim());
    if (remoteIp?.trim()) body.set("remoteip", remoteIp.trim());

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
