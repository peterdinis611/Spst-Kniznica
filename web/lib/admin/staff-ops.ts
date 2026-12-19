import { adminHttp, adminQuery, isAdminHttpStatus } from "@/lib/admin/http";
import {
  mapBookingHistory,
  type BookingHistory,
  type BookingHistoryDto,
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

export type AdminAlert = {
  severity: string;
  source: string;
  code: string;
  message: string;
};

export type AdminAlerts = {
  generatedAt: string;
  actor: string;
  alertCount: number;
  alerts: AdminAlert[];
};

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

export async function fetchClassBookingHistory(className?: string) {
  const raw = await adminHttp<BookingHistoryDto>(
    adminQuery("/api/bookings/history/class", { className }),
  );
  return mapBookingHistory(raw);
}

export function fetchAdminAlerts() {
  return adminHttp<AdminAlerts>("/api/admin/alerts");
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
