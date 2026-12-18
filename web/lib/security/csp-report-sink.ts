export type CspViolationSummary = {
  documentUri?: string;
  violatedDirective?: string;
  blockedUri?: string;
  effectiveDirective?: string;
  disposition?: string;
};

type SinkSnapshot = {
  total: number;
  lastAt: number | null;
  byDirective: Record<string, number>;
  recent: Array<CspViolationSummary & { at: number }>;
};

const MAX_RECENT = 40;
const state: SinkSnapshot = {
  total: 0,
  lastAt: null,
  byDirective: {},
  recent: [],
};

export function summarizeCspReport(raw: string): CspViolationSummary | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const body =
      (parsed["csp-report"] as Record<string, unknown> | undefined) ??
      (Array.isArray(parsed) &&
      parsed[0] &&
      typeof parsed[0] === "object" &&
      "body" in (parsed[0] as object)
        ? ((parsed[0] as { body?: Record<string, unknown> }).body ?? {})
        : parsed);

    if (!body || typeof body !== "object") return null;

    return {
      documentUri: stringField(body, "document-uri", "documentURL"),
      violatedDirective: stringField(
        body,
        "violated-directive",
        "violatedDirective",
      ),
      blockedUri: stringField(body, "blocked-uri", "blockedURL"),
      effectiveDirective: stringField(
        body,
        "effective-directive",
        "effectiveDirective",
      ),
      disposition: stringField(body, "disposition"),
    };
  } catch {
    return null;
  }
}

function stringField(
  body: Record<string, unknown>,
  ...keys: string[]
): string | undefined {
  for (const key of keys) {
    const value = body[key];
    if (typeof value === "string" && value.trim()) return value.slice(0, 500);
  }
  return undefined;
}

export function recordCspViolation(summary: CspViolationSummary): SinkSnapshot {
  const at = Date.now();
  const directive =
    summary.violatedDirective ?? summary.effectiveDirective ?? "unknown";
  state.total += 1;
  state.lastAt = at;
  state.byDirective[directive] = (state.byDirective[directive] ?? 0) + 1;
  state.recent.unshift({ ...summary, at });
  if (state.recent.length > MAX_RECENT) {
    state.recent.length = MAX_RECENT;
  }
  return getCspReportSnapshot();
}

export function getCspReportSnapshot(): SinkSnapshot {
  return {
    total: state.total,
    lastAt: state.lastAt,
    byDirective: { ...state.byDirective },
    recent: [...state.recent],
  };
}

/** Reset counters — tests only. */
export function resetCspReportSinkForTests() {
  state.total = 0;
  state.lastAt = null;
  state.byDirective = {};
  state.recent = [];
}
