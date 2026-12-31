export const cookiesUpdated = "31. 12. 2026";

export const cookieRows = [
  {
    name: "spst_sid / __Host-spst_sid",
    kind: "Nevyhnutné",
    storage: "HttpOnly cookie",
    purpose: "Prihlásenie a relácia. Platí 1 hodinu.",
    consent: "Súhlas netreba",
  },
  {
    name: "spst-consent",
    kind: "Nevyhnutné",
    storage: "localStorage",
    purpose: "Pamätá tvoju voľbu cookies.",
    consent: "Súhlas netreba",
  },
  {
    name: "theme / next-themes",
    kind: "Nevyhnutné",
    storage: "localStorage",
    purpose: "Svetlý, tmavý alebo systémový vzhľad, ktorý si zvolíš.",
    consent: "Súhlas netreba",
  },
  {
    name: "spst-onboarding-dismissed, sprievodca, admin tour",
    kind: "Nevyhnutné",
    storage: "localStorage",
    purpose: "Skryje sprievodcu, ktorý si už zatvoril.",
    consent: "Súhlas netreba",
  },
  {
    name: "MSAL sessionStorage",
    kind: "Nevyhnutné",
    storage: "sessionStorage",
    purpose: "Dočasný stav školského prihlásenia v karte prehliadača.",
    consent: "Súhlas netreba",
  },
  {
    name: "Vlastná analytika webu",
    kind: "Voliteľné",
    storage: "server, bez reklamnej cookie",
    purpose: "Počíta zobrazenia, hľadania a detaily kníh. IP sa neukladá. Rešpektuje Do Not Track.",
    consent: "Len po súhlase",
  },
  {
    name: "Mapa OpenStreetMap",
    kind: "Voliteľné",
    storage: "vložený obsah tretej strany",
    purpose: "Zobrazí polohu školy. Prehliadač sa spojí s OpenStreetMap.",
    consent: "Len po súhlase",
  },
] as const;
