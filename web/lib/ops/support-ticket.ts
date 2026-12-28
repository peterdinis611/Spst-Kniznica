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
const TICKET_CODE_RE = /^T-[A-Z0-9]{4,12}$/;
const SAFE_PATH_RE = /^\/[A-Za-z0-9/_\-.?=&%#]*$/;
const BIDI_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

function stripControls(value: string): string {
  let out = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code === 9 || code === 10) {
      out += char;
      continue;
    }
    if (code < 32) continue;
    out += char;
  }
  return out;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCharCode(Number.parseInt(dec, 10)),
    )
    .replace(/&amp;/gi, "&");
}

export function toPlainText(
  value: string | undefined,
  max: number,
  allowNewlines = false,
): string | undefined {
  if (!value) return undefined;

  const scanLimit = Math.max(max * 4, max);
  let text = value.length <= scanLimit ? value : value.slice(0, scanLimit);
  for (let i = 0; i < 3; i += 1) {
    const decoded = decodeEntities(text);
    if (decoded === text) break;
    text = decoded;
    if (text.length > scanLimit) text = text.slice(0, scanLimit);
  }

  text = text
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(BIDI_RE, "")
    .replace(/\r/g, "");

  text = stripControls(text);

  text = allowNewlines
    ? text.replace(/\t/g, " ").replace(/\n{3,}/g, "\n\n").trim()
    : text.replace(/\s+/g, " ").trim();

  if (!text) return undefined;
  return text.length <= max ? text : text.slice(0, max);
}

export function safeRelativePath(value: string | undefined): string | undefined {
  const path = toPlainText(value, 240);
  if (!path || !SAFE_PATH_RE.test(path) || path.startsWith("//") || path.includes(":")) {
    return undefined;
  }
  return path;
}

export function isSupportTicketKind(value: string): value is SupportTicketKind {
  return (SUPPORT_TICKET_KINDS as readonly string[]).includes(value);
}

export function isSupportTicketCode(value: string | undefined): value is string {
  return Boolean(value && TICKET_CODE_RE.test(value));
}

export function sanitizeSupportTicketPayload(
  input: SupportTicketPayload,
): SanitizedSupportTicket | null {
  if (input.website?.trim()) return null;

  const subject = toPlainText(input.subject, 160);
  const message = toPlainText(input.message, 2000, true);
  const reporterName = toPlainText(input.reporterName, 120);
  const reporterEmail = toPlainText(input.reporterEmail, 320)
    ?.normalize("NFC")
    .toLowerCase();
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
    pagePath: safeRelativePath(input.pagePath),
    reporterName,
    reporterEmail,
    source,
  };
}
