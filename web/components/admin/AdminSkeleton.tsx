import {
  AdminSkeletonCards,
  AdminSkeletonDashboard,
  AdminSkeletonList,
  AdminSkeletonPanel,
  AdminSkeletonShell,
  AdminSkeletonStatus,
} from "@/components/admin/skeleton";
import { cn } from "@/lib/utils";

export type AdminSkeletonVariant =
  | "shell"
  | "dashboard"
  | "panel"
  | "list"
  | "cards";

type AdminSkeletonProps = {
  variant?: AdminSkeletonVariant;
  rows?: number;
  className?: string;
  label?: string;
};

function defaultLabel(variant: AdminSkeletonVariant): string {
  if (variant === "shell") return "Načítavam admin…";
  if (variant === "dashboard") return "Kontrolujem služby…";
  return "Načítavam…";
}

export function AdminSkeleton({
  variant = "panel",
  rows = 4,
  className,
  label,
}: AdminSkeletonProps) {
  const resolvedLabel = label ?? defaultLabel(variant);

  if (variant === "shell") {
    return (
      <AdminSkeletonStatus
        label={resolvedLabel}
        className={cn(
          "relative flex min-h-screen items-center justify-center overflow-hidden bg-paper text-ink",
          className,
        )}
      >
        <AdminSkeletonShell />
      </AdminSkeletonStatus>
    );
  }

  if (variant === "dashboard") {
    return (
      <AdminSkeletonStatus label={resolvedLabel} className={className}>
        <AdminSkeletonDashboard listRows={rows} />
      </AdminSkeletonStatus>
    );
  }

  if (variant === "list") {
    return (
      <AdminSkeletonStatus label={resolvedLabel} className={className}>
        <AdminSkeletonList rows={rows} />
      </AdminSkeletonStatus>
    );
  }

  if (variant === "cards") {
    return (
      <AdminSkeletonStatus label={resolvedLabel} className={className}>
        <AdminSkeletonCards count={rows === 4 ? 5 : rows} />
      </AdminSkeletonStatus>
    );
  }

  return (
    <AdminSkeletonStatus label={resolvedLabel} className={className}>
      <AdminSkeletonPanel rows={rows} />
    </AdminSkeletonStatus>
  );
}

export {
  AdminSkeletonCards,
  AdminSkeletonDashboard,
  AdminSkeletonList,
  AdminSkeletonMetricTiles,
  AdminSkeletonPanel,
  AdminSkeletonShell,
  AdminSkeletonStatus,
} from "@/components/admin/skeleton";
