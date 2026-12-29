/** Entra returns to /login with code/error in the hash or query. */
export function hasMsalRedirectPayload(
  href = typeof window !== "undefined" ? window.location.href : "",
): boolean {
  if (!href) return false;
  try {
    const url = new URL(href);
    const blob = `${url.hash}&${url.search}`;
    return /(?:^|[&#?])(code|error|state|client_info)=/.test(blob);
  } catch {
    return false;
  }
}

export function hasMsalBrowserState(): boolean {
  if (typeof window === "undefined") return false;
  if (hasMsalRedirectPayload()) return true;
  try {
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (
        key &&
        (key.startsWith("msal.") ||
          key.includes("login.windows.net") ||
          key.includes("login.microsoftonline.com"))
      ) {
        return true;
      }
    }
  } catch {
    // Private mode can throw when storage is blocked.
  }
  return window.location.pathname.startsWith("/login");
}
