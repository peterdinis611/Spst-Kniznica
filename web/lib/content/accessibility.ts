import { siteConfig } from "@/lib/site";

export const accessibilityUpdated = "31. 12. 2026";
export const accessibilityStatus = "čiastočne v súlade";

export const accessibilityGaps = [
  {
    title: "Vložená mapa OpenStreetMap",
    titleEn: "Embedded OpenStreetMap",
    detail:
      "Mapa v pätičke je obsah tretej strany. Bez súhlasu s mapou ostáva adresa a odkaz na OpenStreetMap.",
    detailEn:
      "The footer map is third-party content. Without map consent the address and an OpenStreetMap link remain.",
  },
  {
    title: "Správa knižnice /admin",
    titleEn: "Library admin /admin",
    detail:
      "Administrácia je hustý pracovný nástroj. Nie všetky tabuľky a dialógy sú ešte overené podľa WCAG 2.1 AA.",
    detailEn:
      "Admin is a dense work tool. Not every table and dialog has been checked against WCAG 2.1 AA.",
  },
  {
    title: "Ozdobný pohyb",
    titleEn: "Decorative motion",
    detail:
      "Niektoré prechody rešpektujú obmedzený pohyb v systéme. Pri sviatočnom vzhľade môže ostať dekorácia, ktorá nie je nutná na použitie katalógu.",
    detailEn:
      "Some transitions honour reduced motion. The festive theme can still show decoration that the catalogue does not need.",
  },
] as const;

export const accessibilityFeedback =
  "Problém s prístupnosťou nahlás cez formulár Nahlásiť chybu, e-mailom na " +
  siteConfig.email +
  " alebo telefonicky na " +
  siteConfig.phone +
  ". Ak škola nenapraví vec v primeranej lehote, môžeš sa obrátiť na Ministerstvo investícií, regionálneho rozvoja a informatizácie SR: " +
  siteConfig.mirriEmail +
  ".";
