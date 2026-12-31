export const CONSENT_STORAGE_KEY = "spst-consent";
export const CONSENT_EVENT = "spst:consent";
export const CONSENT_VERSION = 1;

export type ConsentState = {
  version: number;
  analytics: boolean;
  maps: boolean;
  updatedAt: string;
};

export const DEFAULT_CONSENT: ConsentState = {
  version: CONSENT_VERSION,
  analytics: false,
  maps: false,
  updatedAt: "",
};

export function parseConsent(raw: string | null): ConsentState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ConsentState>;
    if (value.version !== CONSENT_VERSION) return null;
    if (typeof value.analytics !== "boolean" || typeof value.maps !== "boolean") {
      return null;
    }
    return {
      version: CONSENT_VERSION,
      analytics: value.analytics,
      maps: value.maps,
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
    };
  } catch {
    return null;
  }
}

export function readConsent(): ConsentState | null {
  if (typeof window === "undefined") return null;
  return parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY));
}

export function writeConsent(
  next: Pick<ConsentState, "analytics" | "maps">,
): ConsentState {
  const state: ConsentState = {
    version: CONSENT_VERSION,
    analytics: next.analytics,
    maps: next.maps,
    updatedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(state));
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: state }));
  return state;
}

export function hasAnalyticsConsent(): boolean {
  return readConsent()?.analytics === true;
}

export function hasMapsConsent(): boolean {
  return readConsent()?.maps === true;
}

export function subscribeConsent(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handler = () => onStoreChange();
  window.addEventListener(CONSENT_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CONSENT_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
