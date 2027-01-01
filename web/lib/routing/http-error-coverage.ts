import type { HttpStatusCode } from "./http-status";
import { isHttpStatusCode } from "./http-status";

export type HttpErrorHandling =
  | "page"
  | "mapped-page"
  | "api"
  | "text"
  | "not-applicable";

export type HttpErrorCoverage = {
  code: number;
  name: string;
  canOccur: boolean;
  handling: HttpErrorHandling;
  /** Dedicated Slovak page used when this status becomes a full-page error. */
  page?: HttpStatusCode;
  reason: string;
};

/**
 * RFC 4xx/5xx codes a school library stack can meet, plus the unused ones from
 * the public encyclopedia. The coverage test fails if a producible code has no
 * handling, or if source emits a code missing from this table.
 */
export const HTTP_ERROR_COVERAGE: readonly HttpErrorCoverage[] = [
  {
    code: 400,
    name: "Bad Request",
    canOccur: true,
    handling: "page",
    page: 400,
    reason: "Validácia API, neplatný JSON na BFF a chybné formuláre.",
  },
  {
    code: 401,
    name: "Unauthorized",
    canOccur: true,
    handling: "page",
    page: 401,
    reason: "Chýbajúce prihlásenie na /bookings, /desk, /admin a chránené API.",
  },
  {
    code: 402,
    name: "Payment Required",
    canOccur: false,
    handling: "not-applicable",
    reason: "Knižnica nemá platobnú bránu.",
  },
  {
    code: 403,
    name: "Forbidden",
    canOccur: true,
    handling: "page",
    page: 403,
    reason: "CSRF, AI crawler, staff-only API a personálna časť pre čitateľa.",
  },
  {
    code: 404,
    name: "Not Found",
    canOccur: true,
    handling: "page",
    page: 404,
    reason: "Neznáma stránka alebo chýbajúci záznam v katalógu.",
  },
  {
    code: 405,
    name: "Method Not Allowed",
    canOccur: true,
    handling: "mapped-page",
    page: 400,
    reason: "Nesprávna HTTP metóda na Next alebo ASP.NET route.",
  },
  {
    code: 406,
    name: "Not Acceptable",
    canOccur: true,
    handling: "mapped-page",
    page: 400,
    reason: "Požadovaný formát odpovede server nevie vrátiť.",
  },
  {
    code: 407,
    name: "Proxy Authentication Required",
    canOccur: false,
    handling: "not-applicable",
    reason: "Aplikácia nevyžaduje prihlásenie na proxy.",
  },
  {
    code: 408,
    name: "Request Timeout",
    canOccur: true,
    handling: "mapped-page",
    page: 400,
    reason: "Kestrel môže ukončiť príliš pomalého klienta.",
  },
  {
    code: 409,
    name: "Conflict",
    canOccur: true,
    handling: "page",
    page: 409,
    reason: "ConflictException pri duplicite alebo súbežnej zmene.",
  },
  {
    code: 410,
    name: "Gone",
    canOccur: true,
    handling: "page",
    page: 410,
    reason: "Vyradené AI ingest adresy /llms.txt, /overview.md a *.md.",
  },
  {
    code: 411,
    name: "Length Required",
    canOccur: true,
    handling: "mapped-page",
    page: 400,
    reason: "Kestrel môže odmietnuť telo bez dĺžky.",
  },
  {
    code: 412,
    name: "Precondition Failed",
    canOccur: false,
    handling: "not-applicable",
    reason: "API nepoužíva If-Match ani iné predbežné podmienky.",
  },
  {
    code: 413,
    name: "Content Too Large",
    canOccur: true,
    handling: "page",
    page: 413,
    reason: "BFF limit tela, session, ticket a RequestSizeLimit.",
  },
  {
    code: 414,
    name: "URI Too Long",
    canOccur: true,
    handling: "mapped-page",
    page: 400,
    reason: "Príliš dlhá adresa na Kestrel alebo bráne.",
  },
  {
    code: 415,
    name: "Unsupported Media Type",
    canOccur: true,
    handling: "mapped-page",
    page: 400,
    reason: "ASP.NET odmietne nepodporovaný Content-Type.",
  },
  {
    code: 416,
    name: "Range Not Satisfiable",
    canOccur: false,
    handling: "not-applicable",
    reason: "Katalóg neobsluhuje Range požiadavky na súbory.",
  },
  {
    code: 417,
    name: "Expectation Failed",
    canOccur: false,
    handling: "not-applicable",
    reason: "Klienti knižnice neposielajú Expect: 100-continue ako požiadavku UI.",
  },
  {
    code: 418,
    name: "I'm a teapot",
    canOccur: false,
    handling: "not-applicable",
    reason: "Vyhradený žartovný kód, v aplikácii sa nepoužíva.",
  },
  {
    code: 421,
    name: "Misdirected Request",
    canOccur: false,
    handling: "not-applicable",
    reason: "Jeden verejný host, bez HTTP/2 connection coalescing v appke.",
  },
  {
    code: 422,
    name: "Unprocessable Content",
    canOccur: false,
    handling: "not-applicable",
    reason: "Validácia v tomto stacku vracia 400, nie 422.",
  },
  {
    code: 423,
    name: "Locked",
    canOccur: false,
    handling: "not-applicable",
    reason: "Žiadne WebDAV zámky.",
  },
  {
    code: 424,
    name: "Failed Dependency",
    canOccur: false,
    handling: "not-applicable",
    reason: "Žiadne WebDAV závislé operácie.",
  },
  {
    code: 425,
    name: "Too Early",
    canOccur: false,
    handling: "not-applicable",
    reason: "Aplikácia nespracúva TLS early data.",
  },
  {
    code: 426,
    name: "Upgrade Required",
    canOccur: false,
    handling: "not-applicable",
    reason: "Verejné UI nevyžaduje upgrade protokolu.",
  },
  {
    code: 428,
    name: "Precondition Required",
    canOccur: false,
    handling: "not-applicable",
    reason: "API nevyžaduje If-Match.",
  },
  {
    code: 429,
    name: "Too Many Requests",
    canOccur: true,
    handling: "page",
    page: 429,
    reason: "Rate limit na bráne, BFF a geocode.",
  },
  {
    code: 431,
    name: "Request Header Fields Too Large",
    canOccur: true,
    handling: "mapped-page",
    page: 400,
    reason: "Kestrel limit veľkosti hlavičiek.",
  },
  {
    code: 451,
    name: "Unavailable For Legal Reasons",
    canOccur: false,
    handling: "not-applicable",
    reason: "Právne stránky sú verejné; 451 sa nevracia.",
  },
  {
    code: 500,
    name: "Internal Server Error",
    canOccur: true,
    handling: "page",
    page: 500,
    reason: "Neošetrená výnimka v službe alebo Next.",
  },
  {
    code: 501,
    name: "Not Implemented",
    canOccur: true,
    handling: "mapped-page",
    page: 500,
    reason: "Server môže odmietnuť nepodporovanú funkciu.",
  },
  {
    code: 502,
    name: "Bad Gateway",
    canOccur: true,
    handling: "page",
    page: 502,
    reason: "BFF alebo klient sa nedostane na gateway.",
  },
  {
    code: 503,
    name: "Service Unavailable",
    canOccur: true,
    handling: "page",
    page: 503,
    reason: "Health ready Unhealthy, údržba alebo výpadok služby.",
  },
  {
    code: 504,
    name: "Gateway Timeout",
    canOccur: true,
    handling: "page",
    page: 504,
    reason: "YARP alebo BFF timeout pri čakaní na downstream.",
  },
  {
    code: 505,
    name: "HTTP Version Not Supported",
    canOccur: true,
    handling: "mapped-page",
    page: 500,
    reason: "Server môže odmietnuť nepodporovanú HTTP verziu.",
  },
  {
    code: 506,
    name: "Variant Also Negotiates",
    canOccur: false,
    handling: "not-applicable",
    reason: "Žiadna content negotiation konfigurácia tohto typu.",
  },
  {
    code: 507,
    name: "Insufficient Storage",
    canOccur: false,
    handling: "not-applicable",
    reason: "Aplikácia nevracia WebDAV 507; disk rieši hosting.",
  },
  {
    code: 508,
    name: "Loop Detected",
    canOccur: false,
    handling: "not-applicable",
    reason: "Žiadne WebDAV slučky.",
  },
  {
    code: 510,
    name: "Not Extended",
    canOccur: false,
    handling: "not-applicable",
    reason: "Zastaraný kód, stack ho nepoužíva.",
  },
  {
    code: 511,
    name: "Network Authentication Required",
    canOccur: false,
    handling: "not-applicable",
    reason: "Hotelová Wi-Fi je mimo aplikácie.",
  },
];

const COVERAGE_BY_CODE = new Map(
  HTTP_ERROR_COVERAGE.map((entry) => [entry.code, entry]),
);

export function coverageForHttpError(
  status: number,
): HttpErrorCoverage | undefined {
  return COVERAGE_BY_CODE.get(status);
}

/** Map any 4xx/5xx to a Slovak status page, or 500 when the code is unknown. */
export function pageForHttpError(status: number): HttpStatusCode {
  if (isHttpStatusCode(status)) return status;
  const mapped = coverageForHttpError(status)?.page;
  if (mapped) return mapped;
  if (status >= 500 && status <= 599) return 500;
  if (status >= 400 && status <= 499) return 400;
  return 500;
}

export const HTTP_ERROR_ENCYCLOPEDIA_CODES = HTTP_ERROR_COVERAGE.map(
  (entry) => entry.code,
);
