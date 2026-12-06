import { DEV_SESSION_PLACEHOLDER } from "@/lib/auth/session-constants";

const SEAL_PREFIX = "v1.";

function resolveSessionSecret(): string {
  const fromEnv =
    process.env.SPST_SESSION_SECRET?.trim() ||
    process.env.InternalApi__SharedKey?.trim() ||
    "";
  if (fromEnv.length >= 32) return fromEnv;
  if (process.env.NODE_ENV !== "production") {
    return "spst-dev-session-secret-min-32-chars!!";
  }
  throw new Error(
    "SPST_SESSION_SECRET (or InternalApi__SharedKey) must be set (≥32 chars) in production",
  );
}

async function importAesKey(): Promise<CryptoKey> {
  const secret = resolveSessionSecret();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret),
  );
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const binary = atob(padded + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** Seal access token (or DevAuth placeholder) into an opaque cookie value. */
export async function sealAccessToken(accessToken: string): Promise<string> {
  const token = accessToken.trim();
  if (!token) throw new Error("empty token");

  const key = await importAesKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(token);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintext,
  );
  const cipher = new Uint8Array(cipherBuf);
  const packed = new Uint8Array(iv.length + cipher.length);
  packed.set(iv, 0);
  packed.set(cipher, iv.length);
  return `${SEAL_PREFIX}${toBase64Url(packed)}`;
}

/** Unseal cookie value → access token, or null if invalid. */
export async function unsealAccessToken(
  sealed: string | null | undefined,
): Promise<string | null> {
  const raw = sealed?.trim();
  if (!raw) return null;

  // Migration / mistaken plaintext: reject raw JWTs and only allow known DevAuth marker unsealed.
  if (!raw.startsWith(SEAL_PREFIX)) {
    if (
      process.env.NODE_ENV !== "production" &&
      raw === DEV_SESSION_PLACEHOLDER
    ) {
      return DEV_SESSION_PLACEHOLDER;
    }
    return null;
  }

  try {
    const packed = fromBase64Url(raw.slice(SEAL_PREFIX.length));
    if (packed.length < 13) return null;
    const iv = packed.slice(0, 12);
    const cipher = packed.slice(12);
    const key = await importAesKey();
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      cipher,
    );
    const token = new TextDecoder().decode(plainBuf).trim();
    return token || null;
  } catch {
    return null;
  }
}
