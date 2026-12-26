export const SUPPORT_TICKET_KINDS = [
  "bug",
  "catalog",
  "account",
  "other",
] as const;

export type SupportTicketKind = (typeof SUPPORT_TICKET_KINDS)[number];

export type SupportTicketPayload = {
  kind?: string;
  subject?: string;
  message?: string;
  pagePath?: string;
  reporterName?: string;
  reporterEmail?: string;
  source?: string;
  website?: string;
  turnstileToken?: string;
};

export type SanitizedSupportTicket = {
  kind: SupportTicketKind;
  subject: string;
  message: string;
  pagePath?: string;
  reporterName: string;
  reporterEmail: string;
  source: "web" | "admin";
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clip(value: string | undefined, max: number): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return trimmed.length <= max ? trimmed : trimmed.slice(0, max);
}

function stripMarkup(value: string): string {
  return value.replace(/[<>]/g, "").trim();
}

export function isSupportTicketKind(value: string): value is SupportTicketKind {
  return (SUPPORT_TICKET_KINDS as readonly string[]).includes(value);
}

export function sanitizeSupportTicketPayload(
  input: SupportTicketPayload,
): SanitizedSupportTicket | null {
  if (input.website?.trim()) return null;

  const subject = clip(stripMarkup(input.subject ?? ""), 160);
  const message = clip(stripMarkup(input.message ?? ""), 2000);
  const reporterName = clip(stripMarkup(input.reporterName ?? ""), 120);
  const reporterEmail = clip(stripMarkup(input.reporterEmail ?? ""), 320)?.toLowerCase();
  if (!subject || !message || message.length < 10 || !reporterName || !reporterEmail) {
    return null;
  }
  if (!EMAIL_RE.test(reporterEmail)) return null;

  const kindRaw = (input.kind ?? "bug").trim().toLowerCase();
  const kind: SupportTicketKind = isSupportTicketKind(kindRaw) ? kindRaw : "bug";
  const source = input.source === "admin" ? "admin" : "web";

  return {
    kind,
    subject,
    message,
    pagePath: clip(stripMarkup(input.pagePath ?? ""), 240),
    reporterName,
    reporterEmail,
    source,
  };
}
