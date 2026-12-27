import { adminHttp } from "@/lib/admin/http";

export type ServiceHealth = {
  name: string;
  url: string;
  healthy: boolean;
  degraded?: boolean;
  status: string;
  latencyMs?: number | null;
  liveStatus?: string | null;
  liveHttpStatus?: number | null;
  readyUrl?: string | null;
  readyAvailable?: boolean;
  readyStatus?: string | null;
  readyHttpStatus?: number | null;
  readyLatencyMs?: number | null;
  detail?: string | null;
  uptimeSeconds?: number | null;
  workingSetBytes?: number | null;
  threadCount?: number | null;
  httpTotal?: number | null;
  http5xx?: number | null;
  httpAvgDurationMs?: number | null;
  gauges?: Record<string, number> | null;
  checkedAt?: string | null;
};

export type AdminDashboard = {
  generatedAt: string;
  actor: string;
  roles: string[];
  services: ServiceHealth[];
  healthyCount: number;
  degradedCount?: number;
  unhealthyCount: number;
};

export type CatalogStats = {
  books: number;
  authors: number;
  categories: number;
  availableBooks: number;
  partial: boolean;
};

export type BookingStats = {
  total: number;
  reserved: number;
  active: number;
  overdue: number;
  returned: number;
  cancelled: number;
  partial: boolean;
};

export type BookingAttentionSection = "overdue" | "dueSoon" | "pickup";

export type BookingAttention = {
  id: string;
  bookId: string;
  bookTitle?: string | null;
  section?: BookingAttentionSection | null;
  borrowerName: string;
  borrowerEmail: string;
  status: number;
  dueDate: string;
};

export type SchoolYearStats = {
  schoolYear: string;
  from: string;
  totalLoans: number;
  /** 0–1: overdue now or returned late ÷ total loans */
  overdueRate: number;
  topTitles: Array<{ title: string; count: number }>;
  loansByCategory: Array<{ category: string; count: number }>;
  partial: boolean;
};

export type AdminOverview = {
  generatedAt: string;
  actor: string;
  roles: string[];
  catalog: CatalogStats;
  bookings: BookingStats;
  services: ServiceHealth[];
  healthyCount: number;
  degradedCount?: number;
  unhealthyCount: number;
  attention: BookingAttention[];
  schoolYear?: SchoolYearStats;
};

export type ServiceRegistry = {
  generatedAt: string;
  services: Array<{
    name: string;
    configKey: string;
    baseUrl: string;
    healthUrl: string;
  }>;
};

export type AdminProbe = {
  generatedAt: string;
  services: ServiceHealth[];
  healthyCount: number;
  degradedCount?: number;
  unhealthyCount: number;
};

export function fetchAdminOverview() {
  return adminHttp<AdminOverview>("/api/admin/overview");
}

export function fetchAdminProbe() {
  return adminHttp<AdminProbe>("/api/admin/probe");
}

export function fetchAdminServices() {
  return adminHttp<ServiceRegistry>("/api/admin/services");
}

export function fetchAdminAttention() {
  return adminHttp<BookingAttention[]>("/api/admin/attention");
}
