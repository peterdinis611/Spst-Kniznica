import {
  DEV_SESSION_PLACEHOLDER,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth/session-constants";

const SEAL_PREFIX = "v2.";
const LEGACY_SEAL_PREFIX = "v1.";

type SealedSession = {
  t: string;
  iat: number;
  exp: number;
};

function resolveSessionSecret(): string {
  const fromEnv =
    process.env.SPST_SESSION_SECRET?.trim() ||
    "";
  if (fromEnv.length >= 32) return fromEnv;
  if (process.env.NODE_ENV !== "production") {
    return "spst-dev-session-secret-min-32-chars!!";
  }
  throw new Error(
    "SPST_SESSION_SECRET must be set (≥32 chars) in production",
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

async function decryptPacked(packed: Uint8Array): Promise<string | null> {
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
}

/** Seal access token (or DevAuth placeholder) into an opaque cookie value. */
export async function sealAccessToken(accessToken: string): Promise<string> {
  const token = accessToken.trim();
  if (!token) throw new Error("empty token");

  const now = Math.floor(Date.now() / 1000);
  const payload: SealedSession = {
    t: token,
    iat: now,
    exp: now + SESSION_MAX_AGE_SECONDS,
  };

  const key = await importAesKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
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

function parseSealedSession(plain: string): string | null {
  try {
    const parsed = JSON.parse(plain) as Partial<SealedSession>;
    const token = parsed.t?.trim();
    const exp = Number(parsed.exp);
    const iat = Number(parsed.iat);
    if (!token || !Number.isFinite(exp) || !Number.isFinite(iat)) return null;
    const now = Math.floor(Date.now() / 1000);
    if (exp <= now || iat > now + 60) return null;
    return token;
  } catch {
    return null;
  }
}

/** Unseal cookie value → access token, or null if invalid. */
export async function unsealAccessToken(
  sealed: string | null | undefined,
): Promise<string | null> {
  const raw = sealed?.trim();
  if (!raw) return null;

  // Migration / mistaken plaintext: reject raw JWTs and only allow known DevAuth marker unsealed.
  if (!raw.startsWith(SEAL_PREFIX) && !raw.startsWith(LEGACY_SEAL_PREFIX)) {
    if (
      process.env.NODE_ENV !== "production" &&
      raw === DEV_SESSION_PLACEHOLDER
    ) {
      return DEV_SESSION_PLACEHOLDER;
    }
    return null;
  }

  try {
    if (raw.startsWith(SEAL_PREFIX)) {
      const packed = fromBase64Url(raw.slice(SEAL_PREFIX.length));
      const plain = await decryptPacked(packed);
      return plain ? parseSealedSession(plain) : null;
    }

    // v1 cookies remain valid until Max-Age so a deploy does not force a mass re-login.
    const packed = fromBase64Url(raw.slice(LEGACY_SEAL_PREFIX.length));
    return decryptPacked(packed);
  } catch {
    return null;
  }
}
