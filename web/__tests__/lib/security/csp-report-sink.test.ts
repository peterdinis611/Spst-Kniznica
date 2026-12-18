import { describe, expect, it, beforeEach } from "vitest";
import {
  getCspReportSnapshot,
  recordCspViolation,
  resetCspReportSinkForTests,
  summarizeCspReport,
} from "@/lib/security/csp-report-sink";

describe("csp-report-sink", () => {
  beforeEach(() => {
    resetCspReportSinkForTests();
  });

  it("parses legacy csp-report payloads", () => {
    const summary = summarizeCspReport(
      JSON.stringify({
        "csp-report": {
          "document-uri": "https://kniznica.test/books",
          "violated-directive": "script-src",
          "blocked-uri": "inline",
        },
      }),
    );
    expect(summary?.violatedDirective).toBe("script-src");
    expect(summary?.documentUri).toContain("/books");
  });

  it("records counters for GET metrics", () => {
    recordCspViolation({ violatedDirective: "script-src", blockedUri: "inline" });
    recordCspViolation({ violatedDirective: "img-src", blockedUri: "https://evil.test/x.png" });
    const snap = getCspReportSnapshot();
    expect(snap.total).toBe(2);
    expect(snap.byDirective["script-src"]).toBe(1);
    expect(snap.byDirective["img-src"]).toBe(1);
    expect(snap.recent).toHaveLength(2);
  });
});
