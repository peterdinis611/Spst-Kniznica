export const HTTP_STATUS_PAGE_CODES = [
  400, 401, 403, 404, 409, 410, 413, 429, 500, 502, 503, 504,
] as const;

export type HttpStatusCode = (typeof HTTP_STATUS_PAGE_CODES)[number];

export type HttpStatusAction = {
  href: string;
  label: string;
  primary?: boolean;
};

export type HttpStatusCopy = {
  code: HttpStatusCode;
  eyebrow: string;
  title: string;
  description: string;
  actions: HttpStatusAction[];
};

export const HTTP_STATUS_COPY: Record<HttpStatusCode, HttpStatusCopy> = {
  400: {
    code: 400,
    eyebrow: "400 · chybná požiadavka",
    title: "Požiadavka nedáva zmysel",
    description:
      "Server nerozumie tejto požiadavke. Skontroluj adresu alebo odoslané údaje a skús to znova.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/books", label: "Katalóg kníh" },
    ],
  },
  401: {
    code: 401,
    eyebrow: "401 · bez prístupu",
    title: "Nie si prihlásený",
    description:
      "Táto časť knižnice je len pre prihlásených. Prihlás sa školským účtom (Entra) a skús to znova.",
    actions: [
      { href: "/login", label: "Prihlásiť sa", primary: true },
      { href: "/", label: "Domov" },
    ],
  },
  403: {
    code: 403,
    eyebrow: "403 · prístup zakázaný",
    title: "Sem nemáš prístup",
    description:
      "Táto časť knižnice je len pre oprávnený personál. Ak potrebuješ vstup, ozvi sa knihovníkovi.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/contact", label: "Kontakt" },
    ],
  },
  404: {
    code: 404,
    eyebrow: "404 · mimo regálov",
    title: "Stránka neexistuje",
    description:
      "Táto cesta v katalógu SPST nie je. Skontroluj URL, alebo sa vráť na úvodnú stránku.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/books", label: "Katalóg kníh" },
    ],
  },
  409: {
    code: 409,
    eyebrow: "409 · konflikt",
    title: "Stav sa medzitým zmenil",
    description:
      "Táto operácia koliduje s aktuálnym stavom záznamu. Obnov stránku a skús to znova.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/books", label: "Katalóg kníh" },
    ],
  },
  410: {
    code: 410,
    eyebrow: "410 · natrvalo odstránené",
    title: "Tento obsah už nie je",
    description:
      "Táto adresa bola vyradená a už sa nevracia. Pokračuj v katalógu alebo na úvodnej stránke.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/books", label: "Katalóg kníh" },
    ],
  },
  413: {
    code: 413,
    eyebrow: "413 · príliš veľký obsah",
    title: "Obsah je príliš veľký",
    description:
      "Odoslaný súbor alebo formulár prekročil limit. Zmenši obsah a skús to znova.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/report-issue", label: "Nahlásiť problém" },
    ],
  },
  429: {
    code: 429,
    eyebrow: "429 · príliš veľa požiadaviek",
    title: "Spomaľ na chvíľu",
    description:
      "Prekročil si limit požiadaviek. Počkaj niekoľko sekúnd a skús to znova. Boty, scraping a hromadná automatizácia môžu viesť k obmedzeniu prístupu.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/usage-rules", label: "Pravidlá používania" },
    ],
  },
  500: {
    code: 500,
    eyebrow: "500 · vnútorná chyba",
    title: "Niečo sa pokazilo",
    description:
      "Na serveri nastala neočakávaná chyba. Skús obnoviť stránku. Ak problém pretrváva, napíš správcovi.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/books", label: "Katalóg kníh" },
    ],
  },
  502: {
    code: 502,
    eyebrow: "502 · zlá brána",
    title: "API brána neodpovedá",
    description:
      "Aplikácia sa nedokázala spojiť s API bránou. Skontroluj, či beží brána (port 5200), a skús to znova.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/503", label: "Stav služby" },
    ],
  },
  503: {
    code: 503,
    eyebrow: "503 · nedostupné",
    title: "Služba dočasne mimo",
    description:
      "Knižničné API je dočasne nedostupné (údržba alebo výpadok). Skús to o chvíľu — katalóg sa vráti.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/books", label: "Skúsiť katalóg" },
    ],
  },
  504: {
    code: 504,
    eyebrow: "504 · brána sa nedočkala",
    title: "Odpoveď prišla neskoro",
    description:
      "API brána čakala na službu príliš dlho. Skús to o chvíľu znova — katalóg sa môže medzitým vrátiť.",
    actions: [
      { href: "/", label: "Domov", primary: true },
      { href: "/503", label: "Stav služby" },
    ],
  },
};

export function isHttpStatusCode(value: number): value is HttpStatusCode {
  return (HTTP_STATUS_PAGE_CODES as readonly number[]).includes(value);
}
