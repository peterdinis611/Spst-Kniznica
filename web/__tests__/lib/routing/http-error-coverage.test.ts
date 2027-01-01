import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ApiHttpError } from "@/lib/api/errors";
import { statusFromRouteError } from "@/lib/ops/route-error-status";
import {
  HTTP_ERROR_COVERAGE,
  HTTP_ERROR_ENCYCLOPEDIA_CODES,
  coverageForHttpError,
  pageForHttpError,
} from "@/lib/routing/http-error-coverage";
import {
  HTTP_STATUS_COPY,
  HTTP_STATUS_PAGE_CODES,
  isHttpStatusCode,
} from "@/lib/routing/http-status";

const USER_ENCYCLOPEDIA = [
  400, 401, 402, 403, 404, 405, 406, 407, 408, 409, 410, 411, 412, 413, 414,
  415, 416, 417, 418, 421, 422, 423, 424, 425, 426, 428, 429, 431, 451, 500,
  501, 502, 503, 504, 505, 506, 507, 508, 510, 511,
] as const;

const HTTP_STATUS_CODE_NAMES: Record<string, number> = {
  BadRequest: 400,
  Unauthorized: 401,
  PaymentRequired: 402,
  Forbidden: 403,
  NotFound: 404,
  MethodNotAllowed: 405,
  NotAcceptable: 406,
  ProxyAuthenticationRequired: 407,
  RequestTimeout: 408,
  Conflict: 409,
  Gone: 410,
  LengthRequired: 411,
  PreconditionFailed: 412,
  RequestEntityTooLarge: 413,
  PayloadTooLarge: 413,
  RequestUriTooLong: 414,
  UriTooLong: 414,
  UnsupportedMediaType: 415,
  RequestedRangeNotSatisfiable: 416,
  ExpectationFailed: 417,
  MisdirectedRequest: 421,
  UnprocessableEntity: 422,
  UnprocessableContent: 422,
  Locked: 423,
  FailedDependency: 424,
  TooEarly: 425,
  UpgradeRequired: 426,
  PreconditionRequired: 428,
  TooManyRequests: 429,
  RequestHeaderFieldsTooLarge: 431,
  UnavailableForLegalReasons: 451,
  InternalServerError: 500,
  NotImplemented: 501,
  BadGateway: 502,
  ServiceUnavailable: 503,
  GatewayTimeout: 504,
  HttpVersionNotSupported: 505,
  VariantAlsoNegotiates: 506,
  InsufficientStorage: 507,
  LoopDetected: 508,
  NotExtended: 510,
  NetworkAuthenticationRequired: 511,
};

const REPO_ROOT = path.resolve(process.cwd(), "..");
const WEB_ROOT = process.cwd();
const SCAN_ROOTS = [path.join(REPO_ROOT, "src"), path.join(WEB_ROOT)];
const SKIP_DIR = new Set([
  "node_modules",
  ".next",
  "bin",
  "obj",
  "coverage",
  "storybook-static",
  "playwright-report",
  "test-results",
  "__tests__",
  "e2e",
]);
const SKIP_FILE =
  /(\.test|\.spec|\.stories)\.(ts|tsx|cs)$|Tests\.cs$|Test\.cs$/;

function walk(dir: string, files: string[] = []): string[] {
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIR.has(entry)) continue;
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full, files);
      continue;
    }
    if (!/\.(cs|ts|tsx)$/.test(entry) || SKIP_FILE.test(entry)) continue;
    files.push(full);
  }
  return files;
}

function collectEmittedStatuses(): Map<number, string[]> {
  const found = new Map<number, string[]>();
  const add = (code: number, file: string) => {
    if (code < 400 || code > 599) return;
    const rel = path.relative(REPO_ROOT, file);
    const list = found.get(code) ?? [];
    if (!list.includes(rel)) list.push(rel);
    found.set(code, list);
  };

  const patterns = [
    /\bstatus:\s*([45]\d\d)\b/g,
    /StatusCodes\.Status([45]\d\d)/g,
    /\bStatusCode\(([45]\d\d)\)/g,
    /StatusCode\s*=\s*([45]\d\d)\b/g,
    /HttpStatusCode\.([A-Za-z]+)/g,
  ];

  for (const root of SCAN_ROOTS) {
    for (const file of walk(root)) {
      const text = readFileSync(file, "utf8");
      for (const pattern of patterns) {
        pattern.lastIndex = 0;
        for (const match of text.matchAll(pattern)) {
          const token = match[1];
          if (!token) continue;
          const code = /^\d+$/.test(token)
            ? Number(token)
            : HTTP_STATUS_CODE_NAMES[token];
          if (code) add(code, file);
        }
      }
    }
  }
  return found;
}

describe("HTTP error encyclopedia coverage", () => {
  it("lists every 4xx/5xx code from the public encyclopedia", () => {
    expect([...HTTP_ERROR_ENCYCLOPEDIA_CODES].sort((a, b) => a - b)).toEqual(
      [...USER_ENCYCLOPEDIA],
    );
  });

  it("gives every producible code a handling path", () => {
    for (const entry of HTTP_ERROR_COVERAGE) {
      expect(entry.reason.length).toBeGreaterThan(8);
      if (!entry.canOccur) {
        expect(entry.handling).toBe("not-applicable");
        expect(entry.page).toBeUndefined();
        continue;
      }
      expect(entry.handling).not.toBe("not-applicable");
      const page = entry.page;
      expect(page).toBeDefined();
      if (page === undefined) continue;
      expect(isHttpStatusCode(page)).toBe(true);
      expect(pageForHttpError(entry.code)).toBe(page);
    }
  });

  it("keeps unused encyclopedia codes out of the status panel", () => {
    for (const entry of HTTP_ERROR_COVERAGE.filter((item) => !item.canOccur)) {
      expect(isHttpStatusCode(entry.code)).toBe(false);
    }
    expect(coverageForHttpError(418)?.canOccur).toBe(false);
    expect(isHttpStatusCode(418)).toBe(false);
  });
});

describe("HTTP status pages", () => {
  it("has Slovak copy and a route for every dedicated page code", () => {
    for (const code of HTTP_STATUS_PAGE_CODES) {
      const copy = HTTP_STATUS_COPY[code];
      expect(copy.code).toBe(code);
      expect(copy.title.length).toBeGreaterThan(3);
      expect(copy.description.length).toBeGreaterThan(10);
      expect(copy.eyebrow).toContain(String(code));
      expect(copy.actions.some((action) => action.primary)).toBe(true);

      const pageFile = path.join(WEB_ROOT, "app", String(code), "page.tsx");
      expect(existsSync(pageFile), `missing page for ${code}`).toBe(true);
    }
    expect(existsSync(path.join(WEB_ROOT, "app", "not-found.tsx"))).toBe(true);
  });
});

describe("emitted HTTP errors in source", () => {
  const emitted = collectEmittedStatuses();

  it("finds the statuses this stack actually returns", () => {
    for (const code of [400, 401, 403, 404, 409, 410, 413, 429, 500, 502, 503]) {
      expect(emitted.has(code), `source never mentions ${code}`).toBe(true);
    }
  });

  it("registers every emitted 4xx/5xx as a producible covered status", () => {
    const missing: string[] = [];
    for (const [code, files] of emitted) {
      const coverage = coverageForHttpError(code);
      if (!coverage) {
        missing.push(`${code} in ${files.slice(0, 3).join(", ")}`);
        continue;
      }
      expect(coverage.canOccur, `${code} emitted but marked unused`).toBe(true);
      expect(coverage.page, `${code} has no status page mapping`).toBeDefined();
      expect(pageForHttpError(code)).toBe(coverage.page);
    }
    expect(missing).toEqual([]);
  });
});

describe("route errors map onto covered pages", () => {
  it("keeps dedicated page codes", () => {
    for (const code of HTTP_STATUS_PAGE_CODES) {
      expect(
        statusFromRouteError(new ApiHttpError(code, "/api/books", `API ${code}`)),
      ).toBe(code);
    }
  });

  it("maps producible API statuses that have no own page", () => {
    expect(
      statusFromRouteError(new ApiHttpError(405, "/api/books", "API 405")),
    ).toBe(400);
    expect(
      statusFromRouteError(new ApiHttpError(415, "/api/books", "API 415")),
    ).toBe(400);
    expect(statusFromRouteError(new Error("API 504: gateway timeout"))).toBe(
      504,
    );
  });
});
