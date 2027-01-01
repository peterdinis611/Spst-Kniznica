import { siteConfig } from "@/lib/site";

export const privacyUpdated = "31. 12. 2026";

export const privacySections = [
  {
    title: "Prevádzkovateľ",
    body: `${siteConfig.address}. IČO ${siteConfig.ico}, DIČ ${siteConfig.dic}. Zriaďovateľ: ${siteConfig.founder}. Kontakt: ${siteConfig.email}, ${siteConfig.phone}. Školské zásady sú aj na ${siteConfig.schoolGdprUrl}.`,
  },
  {
    title: "Aké údaje spracúvame",
    items: [
      "Verejný katalóg: technické záznamy potrebné na zobrazenie stránky, bez povinného účtu.",
      "Školský účet Microsoft Entra: meno, e-mail, identifikátor účtu a školské role.",
      "Výpožičky: rezervácie, výpožičky, vrátenia, čakací zoznam, obľúbené, predĺženia a pokuty.",
      "Tikety: meno, e-mail, popis chyby a adresa stránky.",
      "E-maily o výpožičkách a hláseniach, ak je odosielanie zapnuté.",
      "Analytika až po súhlase: cesta, vyhľadávací dopyt, detail knihy a hostiteľ odkazujúcej stránky. IP adresu neukladáme.",
    ],
  },
  {
    title: "Na čo údaje používame",
    items: [
      "Prevádzka školskej knižnice a výpožičného pultu.",
      "Prihlásenie a ochrana účtu.",
      "Odpoveď na nahlásenú chybu alebo problém s prístupnosťou.",
      "Súhrnná štatistika používania webu, len ak ju povolíš.",
    ],
  },
  {
    title: "Ako dlho údaje držíme",
    items: [
      "Prihlasovacia cookie platí 1 hodinu.",
      "Analytika: 90 dní.",
      "Aplikačné logy: 14 dní.",
      "Odoslané e-maily: 30 dní.",
      "Auditné záznamy správy: 365 dní.",
      "Výpožičná história ostáva v školskej evidencii, kým ju čitateľ nevymaže alebo kým škola neskončí jej zákonnú potrebu. Otvorenú výpožičku treba najprv vrátiť.",
    ],
  },
  {
    title: "Komu údaje odchádzajú",
    items: [
      "Microsoft — školské prihlásenie Entra ID.",
      "Cloudflare Turnstile — ochrana prihlásenia, rezervácií a formulárov pred botmi, ak je zapnutá.",
      "Poskytovateľ e-mailu školy — správy o výpožičkách a tikety.",
      "OpenStreetMap — až keď povolíš mapu; prehliadač vtedy načíta vloženú mapu.",
      "Hosting webu a databáz — prevádzka aplikácie.",
    ],
  },
  {
    title: "Tvoje práva",
    body: "Môžeš požiadať o prístup, opravu, výmaz, obmedzenie a namietať spracúvanie. Prihlásený čitateľ si v Mojej knižnici stiahne svoje údaje alebo vymaže knižničné záznamy. Sťažnosť môžeš podať na Úrad na ochranu osobných údajov SR.",
  },
  {
    title: "Žiaci",
    body: "Web slúži školskej knižnici. Údaje žiakov spracúva škola na výpožičky a školský účet, nie na reklamu ani predaj.",
  },
] as const;
