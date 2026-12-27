"use client";

import type { ReactNode } from "react";
import { lazy, Suspense } from "react";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";

function ToolFallback() {
  return (
    <div className="p-4 md:p-8">
      <AdminSkeleton variant="panel" rows={5} />
    </div>
  );
}

export function LazyTool({ children }: { children: ReactNode }) {
  return <Suspense fallback={<ToolFallback />}>{children}</Suspense>;
}

export const LazyBookImportPage = lazy(() =>
  import("@/components/admin/tools/BookImportPage").then((m) => ({
    default: m.BookImportPage,
  })),
);
export const LazyDataExportPage = lazy(() =>
  import("@/components/admin/tools/DataExportPage").then((m) => ({
    default: m.DataExportPage,
  })),
);
export const LazyDeskToolsPage = lazy(() =>
  import("@/components/admin/tools/DeskToolsPage").then((m) => ({
    default: m.DeskToolsPage,
  })),
);
export const LazyBarcodeToolsPage = lazy(() =>
  import("@/components/admin/tools/BarcodeToolsPage").then((m) => ({
    default: m.BarcodeToolsPage,
  })),
);
export const LazyBookExistenceLookupPage = lazy(() =>
  import("@/components/admin/tools/BookExistenceLookupPage").then((m) => ({
    default: m.BookExistenceLookupPage,
  })),
);
export const LazyGatewayToolsPage = lazy(() =>
  import("@/components/admin/tools/GatewayToolsPage").then((m) => ({
    default: m.GatewayToolsPage,
  })),
);
export const LazyHealthToolsPage = lazy(() =>
  import("@/components/admin/tools/HealthToolsPage").then((m) => ({
    default: m.HealthToolsPage,
  })),
);
export const LazySeoDiscoveryPage = lazy(() =>
  import("@/components/admin/tools/SeoDiscoveryPage").then((m) => ({
    default: m.SeoDiscoveryPage,
  })),
);
export const LazyServicesRegistryPage = lazy(() =>
  import("@/components/admin/tools/ServicesRegistryPage").then((m) => ({
    default: m.ServicesRegistryPage,
  })),
);
export const LazyCacheToolsPage = lazy(() =>
  import("@/components/admin/tools/CacheToolsPage").then((m) => ({
    default: m.CacheToolsPage,
  })),
);
export const LazyMessagingToolsPage = lazy(() =>
  import("@/components/admin/tools/MessagingToolsPage").then((m) => ({
    default: m.MessagingToolsPage,
  })),
);
export const LazyRolesToolsPage = lazy(() =>
  import("@/components/admin/tools/RolesToolsPage").then((m) => ({
    default: m.RolesToolsPage,
  })),
);
export const LazyRelationsPage = lazy(() =>
  import("@/components/admin/tools/RelationsPage").then((m) => ({
    default: m.RelationsPage,
  })),
);
export const LazyOrdersToolsPage = lazy(() =>
  import("@/components/admin/tools/OrdersToolsPage").then((m) => ({
    default: m.OrdersToolsPage,
  })),
);
export const LazyEmailsToolsPage = lazy(() =>
  import("@/components/admin/tools/EmailsToolsPage").then((m) => ({
    default: m.EmailsToolsPage,
  })),
);
export const LazyLifecycleToolsPage = lazy(() =>
  import("@/components/admin/tools/LifecycleToolsPage").then((m) => ({
    default: m.LifecycleToolsPage,
  })),
);
export const LazyLinksToolsPage = lazy(() =>
  import("@/components/admin/tools/LinksToolsPage").then((m) => ({
    default: m.LinksToolsPage,
  })),
);
export const LazyAccountPage = lazy(() =>
  import("@/components/admin/tools/AccountPage").then((m) => ({
    default: m.AccountPage,
  })),
);
export const LazyAuthSettingsPage = lazy(() =>
  import("@/components/admin/tools/AuthSettingsPage").then((m) => ({
    default: m.AuthSettingsPage,
  })),
);
export const LazyAppearanceToolsPage = lazy(() =>
  import("@/components/admin/tools/AppearanceToolsPage").then((m) => ({
    default: m.AppearanceToolsPage,
  })),
);
export const LazyWaitlistToolsPage = lazy(() =>
  import("@/components/admin/tools/WaitlistToolsPage").then((m) => ({
    default: m.WaitlistToolsPage,
  })),
);
export const LazyLoanPolicyPage = lazy(() =>
  import("@/components/admin/tools/LoanPolicyPage").then((m) => ({
    default: m.LoanPolicyPage,
  })),
);
export const LazyInventoryToolsPage = lazy(() =>
  import("@/components/admin/tools/InventoryToolsPage").then((m) => ({
    default: m.InventoryToolsPage,
  })),
);
export const LazyReportsToolsPage = lazy(() =>
  import("@/components/admin/tools/ReportsToolsPage").then((m) => ({
    default: m.ReportsToolsPage,
  })),
);
export const LazyClassHistoryToolsPage = lazy(() =>
  import("@/components/admin/tools/ClassHistoryToolsPage").then((m) => ({
    default: m.ClassHistoryToolsPage,
  })),
);
export const LazyAlertsToolsPage = lazy(() =>
  import("@/components/admin/tools/AlertsToolsPage").then((m) => ({
    default: m.AlertsToolsPage,
  })),
);
export const LazyTicketsToolsPage = lazy(() =>
  import("@/components/admin/tools/TicketsToolsPage").then((m) => ({
    default: m.TicketsToolsPage,
  })),
);
export const LazyAnalyticsToolsPage = lazy(() =>
  import("@/components/admin/tools/AnalyticsToolsPage").then((m) => ({
    default: m.AnalyticsToolsPage,
  })),
);
export const LazyRetentionToolsPage = lazy(() =>
  import("@/components/admin/tools/RetentionToolsPage").then((m) => ({
    default: m.RetentionToolsPage,
  })),
);
export const LazyFinesToolsPage = lazy(() =>
  import("@/components/admin/tools/FinesToolsPage").then((m) => ({
    default: m.FinesToolsPage,
  })),
);
export const LazyLabelsToolsPage = lazy(() =>
  import("@/components/admin/tools/LabelsToolsPage").then((m) => ({
    default: m.LabelsToolsPage,
  })),
);
export const LazyOutboxToolsPage = lazy(() =>
  import("@/components/admin/tools/OutboxToolsPage").then((m) => ({
    default: m.OutboxToolsPage,
  })),
);
