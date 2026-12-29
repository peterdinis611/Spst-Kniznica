import { adminHttp, adminQuery, isAdminHttpStatus } from "@/lib/admin/http";
import type {
  BookingHistory,
  BookingHistoryDto,
} from "@/lib/bookings/history-map";
import {
  mapBookingHistory,
} from "@/lib/bookings/history-map";

export type InventorySession = {
  id: string;
  startedAt: string;
  closedAt: string | null;
  startedBy: string;
  notes: string | null;
  scanCount: number;
  matchedCount: number;
  unknownCount: number;
};

export type InventoryScan = {
  id: string;
  copyId: string | null;
  code: string;
  result: string;
  scannedAt: string;
};

export type InventoryCopyIssue = {
  copyId: string;
  bookId: string;
  inventoryNumber: string;
  barcode: string | null;
  status: string;
  shelfLocation: string | null;
};

export type InventoryReport = {
  session: InventorySession;
  expectedCount: number;
  matchedCount: number;
  missing: InventoryCopyIssue[];
  damagedOrLost: InventoryCopyIssue[];
  unknownScans: InventoryScan[];
};

export type BookingReportSummary = {
  from: string;
  to: string;
  total: number;
  reserved: number;
  active: number;
  overdue: number;
  returned: number;
  cancelled: number;
  topBooks: Array<{ bookId: string; title: string; count: number }>;
};

export type BookingMonthlyReport = {
  year: number;
  months: Array<{
    month: number;
    loans: number;
    returns: number;
    overdueOpened: number;
  }>;
};

export type { BookingHistory };

export type AdminAlertFact = {
  label: string;
  value: string;
};

export type AdminAlertSample = {
  id: string;
  occurredAt: string;
  level: string;
  source?: string | null;
  message: string;
  traceId?: string | null;
  exception?: string | null;
};

export type AdminAlertIncident = {
  key: string;
  kind: string;
  title: string;
  summary: string;
  source?: string | null;
  count: number;
  lastOccurredAt: string;
  samples?: AdminAlertSample[];
};

export type AdminAlertSeriesPoint = {
  label: string;
  at?: string | null;
  count: number;
};

export type AdminAlert = {
  severity: string;
  source: string;
  code: string;
  title?: string;
  message: string;
  href?: string | null;
  facts?: AdminAlertFact[];
  samples?: AdminAlertSample[];
  incidents?: AdminAlertIncident[];
};

export type AdminAlertOverview = {
  healthyCount: number;
  degradedCount?: number;
  unhealthyCount: number;
  emailsAvailable?: boolean | null;
  smtpEnabled?: boolean | null;
  emailHost?: string | null;
  emailPort?: number | null;
  emailRecentCount?: number | null;
  failedEmailCount?: number | null;
  logsAvailable?: boolean | null;
  logTotal?: number | null;
  logLast24Hours?: number | null;
  errorsLast24Hours?: number | null;
  logErrorWarningThreshold: number;
  logErrorCriticalThreshold: number;
  diskName?: string | null;
  diskFreeRatio?: number | null;
  diskFreeBytes?: number | null;
  diskTotalBytes?: number | null;
  minFreeDiskRatio: number;
  criticalFreeDiskRatio: number;
  errorsBySource?: AdminAlertSeriesPoint[];
  errorsByHour?: AdminAlertSeriesPoint[];
};

export type AdminAlertNotify = {
  enabled: boolean;
  recipients: string[];
  lastStatus: string;
  lastReason?: string | null;
  lastRecipient?: string | null;
  lastError?: string | null;
  lastSentAt?: string | null;
  intervalSeconds: number;
};

export type AdminAlerts = {
  generatedAt: string;
  actor: string;
  alertCount: number;
  overview?: AdminAlertOverview;
  notify?: AdminAlertNotify;
  alerts: AdminAlert[];
};

export function alertHeadline(alert: Pick<AdminAlert, "title" | "message">): string {
  const title = alert.title?.trim();
  return title && title.length > 0 ? title : alert.message;
}

export function alertCanOpen(href: string | null | undefined, isAdmin: boolean): boolean {
  if (!href) return false;
  if (href === "/logs" || href.startsWith("/logs/")) return isAdmin;
  return true;
}

export function formatAlertBytes(bytes: number): string {
  const units = ["B", "kB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toLocaleString("sk-SK", { maximumFractionDigits: 1 })} ${units[unit]}`;
}

export function formatAlertPercent(ratio: number): string {
  return `${Math.round(ratio * 100).toLocaleString("sk-SK")} %`;
}

export type ApplicationLogStats = {
  total: number;
  last24Hours: number;
  errorsLast24Hours: number;
};

export type PurgeResult = {
  deleted: number;
  keepDays: number;
};

export const MONTH_LABEL_SK = [
  "",
  "január",
  "február",
  "marec",
  "apríl",
  "máj",
  "jún",
  "júl",
  "august",
  "september",
  "október",
  "november",
  "december",
] as const;

export function clampKeepDays(value: number): number {
  if (!Number.isFinite(value)) return 90;
  return Math.min(3650, Math.max(7, Math.trunc(value)));
}

export async function fetchOpenInventorySession(): Promise<InventorySession | null> {
  try {
    return await adminHttp<InventorySession>("/api/books/inventory/sessions/open");
  } catch (error) {
    if (isAdminHttpStatus(error, 404)) return null;
    throw error;
  }
}

export function startInventorySession(notes?: string) {
  return adminHttp<InventorySession>(
    "/api/books/inventory/sessions",
    { method: "POST" },
    { notes: notes?.trim() || null },
  );
}

export function scanInventorySession(sessionId: string, code: string) {
  return adminHttp<InventoryScan>(
    `/api/books/inventory/sessions/${sessionId}/scan`,
    { method: "POST" },
    { code },
  );
}

export function closeInventorySession(sessionId: string) {
  return adminHttp<InventoryReport>(
    `/api/books/inventory/sessions/${sessionId}/close`,
    { method: "POST" },
  );
}

export function fetchInventoryReport(sessionId: string) {
  return adminHttp<InventoryReport>(
    `/api/books/inventory/sessions/${sessionId}/report`,
  );
}

export type InventorySummary = {
  sessions: number;
  openSessions: number;
  lastMissing: number;
  damagedOrLost: number;
  recent: InventorySession[];
};

export type CopyLabel = {
  copyId: string;
  bookId: string;
  title: string;
  author: string;
  inventoryNumber: string;
  barcode: string | null;
  shelfLocation: string | null;
};

export type FineRow = {
  bookingId: string;
  bookId: string;
  bookTitle: string;
  borrowerName: string;
  borrowerEmail: string;
  dueDate: string;
  returnedAt: string | null;
  amount: number;
  paid: boolean;
  waived: boolean;
  note: string | null;
};

export type ClassReport = {
  className: string;
  students: number;
  open: number;
  overdue: number;
  rows: Array<{
    email: string;
    name: string;
    open: number;
    overdue: number;
    items: Array<{
      id: string;
      bookTitle?: string;
      dueDate: string;
      status: string | number;
      borrowerName: string;
    }>;
  }>;
};

export function fetchInventorySummary() {
  return adminHttp<InventorySummary>("/api/books/inventory/reports/summary");
}

export function fetchCopyLabels(bookId?: string) {
  return adminHttp<CopyLabel[]>(
    adminQuery("/api/books/labels", { bookId }),
  );
}

export function fetchStaffFines() {
  return adminHttp<FineRow[]>("/api/bookings/fines");
}

export function payFine(bookingId: string, note?: string) {
  return adminHttp<FineRow>(
    `/api/bookings/${bookingId}/fine/pay`,
    { method: "POST" },
    { note: note?.trim() || null },
  );
}

export function waiveFine(bookingId: string, note?: string) {
  return adminHttp<FineRow>(
    `/api/bookings/${bookingId}/fine/waive`,
    { method: "POST" },
    { note: note?.trim() || null },
  );
}

export function fetchClassReport(className?: string) {
  return adminHttp<ClassReport>(
    adminQuery("/api/bookings/reports/class", { className }),
  );
}

export function fetchBookingReportSummary(from?: string, to?: string) {
  return adminHttp<BookingReportSummary>(
    adminQuery("/api/bookings/reports/summary", { from, to }),
  );
}

export function fetchBookingReportMonthly(year: number) {
  return adminHttp<BookingMonthlyReport>(
    adminQuery("/api/bookings/reports/monthly", { year }),
  );
}

export type CatalogOpsReport = {
  duplicateGroupCount: number;
  textbookCount: number;
  textbookCopies: number;
  duplicates: Array<{
    title: string;
    author: string;
    count: number;
    books: Array<{ id: string; isbn?: string | null; totalCopies: number; isTextbook: boolean }>;
  }>;
  textbooks: Array<{
    id: string;
    title: string;
    author: string;
    isbn?: string | null;
    totalCopies: number;
    availableCopies: number;
    shelfLocation?: string | null;
  }>;
};

export function fetchCatalogOpsReport() {
  return adminHttp<CatalogOpsReport>("/api/books/reports");
}

export async function fetchClassBookingHistory(className?: string) {
  const raw = await adminHttp<BookingHistoryDto>(
    adminQuery("/api/bookings/history/class", { className }),
  );
  return mapBookingHistory(raw);
}

export async function fetchAdminAlerts(): Promise<AdminAlerts> {
  const data = await adminHttp<AdminAlerts>("/api/admin/alerts");
  return {
    ...data,
    overview: data.overview
      ? {
          ...data.overview,
          errorsBySource: data.overview.errorsBySource ?? [],
          errorsByHour: data.overview.errorsByHour ?? [],
        }
      : data.overview,
    notify: data.notify
      ? {
          ...data.notify,
          recipients: data.notify.recipients ?? [],
        }
      : data.notify,
    alerts: (data.alerts ?? []).map((alert) => ({
      ...alert,
      facts: alert.facts ?? [],
      samples: alert.samples ?? [],
      incidents: (alert.incidents ?? []).map((incident) => ({
        ...incident,
        samples: incident.samples ?? [],
      })),
    })),
  };
}

export function fetchLogStats() {
  return adminHttp<ApplicationLogStats>("/api/logs/stats");
}

export function purgeLogs(keepDays: number) {
  return adminHttp<PurgeResult>(
    adminQuery("/api/logs/purge", { keepDays: clampKeepDays(keepDays) }),
    { method: "POST" },
  );
}

export function purgeAuditLogs(keepDays: number) {
  return adminHttp<PurgeResult>(
    adminQuery("/api/admin/audit-logs/purge", {
      keepDays: clampKeepDays(keepDays),
    }),
    { method: "POST" },
  );
}

export function purgeEmails(keepDays: number) {
  return adminHttp<PurgeResult>(
    adminQuery("/api/emails/purge", { keepDays: clampKeepDays(keepDays) }),
    { method: "POST" },
  );
}

export function purgeAnalytics(keepDays: number) {
  return adminHttp<PurgeResult>(
    adminQuery("/api/analytics/purge", { keepDays: clampKeepDays(keepDays) }),
    { method: "POST" },
  );
}
