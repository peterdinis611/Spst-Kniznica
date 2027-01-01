import { siteConfig } from "@/lib/site";

export const accessibilityUpdated = "1. 1. 2027";
export const accessibilityStatus = "čiastočne v súlade";

export const accessibilityGaps = [
  {
    title: "Vložená mapa OpenStreetMap",
    titleEn: "Embedded OpenStreetMap",
    detail:
      "Mapa v pätičke ostáva voliteľný obsah tretej strany. Adresa, telefón, e-mail a odkaz na OpenStreetMap sú v texte aj bez mapy.",
    detailEn:
      "The footer map remains optional third-party content. The address, phone, email and OpenStreetMap link stay available as text without the map.",
  },
  {
    title: "Správa knižnice /admin",
    titleEn: "Library admin /admin",
    detail:
      "Administrácia má preskočenie menu, nadpisy kariet a pomenované menu. Niektoré husté tabuľky react-admin ešte nie sú overené na každej obrazovke podľa WCAG 2.1 AA.",
    detailEn:
      "Admin now has a skip link, card headings and a named menu. Some dense react-admin tables are still not checked on every screen against WCAG 2.1 AA.",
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
