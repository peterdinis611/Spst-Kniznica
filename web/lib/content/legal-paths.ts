export const PRIVACY_PATH = "/privacy";
export const COOKIES_PATH = "/cookies";
export const ACCESSIBILITY_PATH = "/accessibility";
export const CONTACT_PATH = "/contact";
export const EN_PATH = "/en";
export const EN_PRIVACY_PATH = "/en/privacy";
export const EN_COOKIES_PATH = "/en/cookies";
export const EN_ACCESSIBILITY_PATH = "/en/accessibility";
export const EN_CONTACT_PATH = "/en/contact";

export const LEGAL_NAV = [
  { href: CONTACT_PATH, label: "Kontakt" },
  { href: PRIVACY_PATH, label: "Ochrana osobných údajov" },
  { href: COOKIES_PATH, label: "Cookies" },
  { href: ACCESSIBILITY_PATH, label: "Vyhlásenie o prístupnosti" },
  { href: EN_PATH, label: "English" },
] as const;
