import { NextResponse } from "next/server";
import {
  getCspReportSnapshot,
  recordCspViolation,
  summarizeCspReport,
} from "@/lib/security/csp-report-sink";

const MAX_BODY_BYTES = 8_192;
let lastLogAt = 0;
let lastWebhookAt = 0;

/**
 * Browser CSP violation reports (report-uri / Reporting-Endpoints).
 * Intentionally fire-and-forget — never block page loads.
 */
export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return new NextResponse(null, { status: 204 });
  }

  let raw = "";
  try {
    raw = (await request.text()).slice(0, MAX_BODY_BYTES);
  } catch {
    return new NextResponse(null, { status: 204 });
  }

  if (!raw) {
    return new NextResponse(null, { status: 204 });
  }

  const summary = summarizeCspReport(raw) ?? { violatedDirective: "unparsed" };
  const snap = recordCspViolation(summary);

  const now = Date.now();
  // Soft rate limit noisy Report-Only floods in logs.
  if (now - lastLogAt > 2_000) {
    lastLogAt = now;
    console.warn("[csp-report]", {
      total: snap.total,
      directive: summary.violatedDirective ?? summary.effectiveDirective,
      blocked: summary.blockedUri,
      document: summary.documentUri,
      disposition: summary.disposition,
    });
  }

  const webhook = process.env.CSP_REPORT_WEBHOOK_URL?.trim();
  if (webhook && now - lastWebhookAt > 15_000) {
    lastWebhookAt = now;
    void fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source: "spst-kniznica-csp",
        summary,
        totals: { total: snap.total, byDirective: snap.byDirective },
      }),
    }).catch(() => {
      /* never fail the report sink on webhook errors */
    });
  }

  return new NextResponse(null, { status: 204 });
}

export async function GET() {
  const snap = getCspReportSnapshot();
  return NextResponse.json({
    ok: true,
    sink: "csp-report",
    total: snap.total,
    lastAt: snap.lastAt,
    byDirective: snap.byDirective,
    recent: snap.recent.slice(0, 10),
  });
}
