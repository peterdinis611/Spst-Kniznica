/**
 * HttpOnly sealed session cookie (AES-GCM of Entra AT / DevAuth placeholder).
 * Production uses `__Host-` prefix (Secure + Path=/ + no Domain).
 */
export const SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-spst_sid" : "spst_sid";

/** Legacy raw-AT cookie — cleared on login/logout after migration. */
export const LEGACY_SESSION_COOKIE = "spst_at";

export const SESSION_MAX_AGE_SECONDS = 60 * 60; // 1h — align with typical Entra AT lifetime

export const DEV_SESSION_PLACEHOLDER = "dev-local-session";

export const UNAUTHORIZED_EVENT = "spst:unauthorized";
