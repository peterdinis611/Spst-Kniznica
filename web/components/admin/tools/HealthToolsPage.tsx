"use client";

import { useEffect, useRef } from "react";
import { useNotify, usePermissions } from "react-admin";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { ServiceHealthBoard } from "@/components/admin/ServiceHealthBoard";
import { useAdminProbe } from "@/hooks/use-admin-ops";
import { ToolShell } from "@/components/admin/tools/ToolShell";
import { ManualRestartBanner } from "@/components/admin/tools/ManualRestartBanner";
import { hasAdminRole } from "@/lib/admin/roles";

export function HealthToolsPage() {
  const notify = useNotify();
  const { permissions } = usePermissions();
  const isAdmin = hasAdminRole(permissions);
  const { data, isFetching, isPending, dataUpdatedAt, refetch, error } =
    useAdminProbe();
  const lastError = useRef<unknown>(null);

  useEffect(() => {
    if (!error || error === lastError.current) return;
    lastError.current = error;
    notify(error instanceof Error ? error.message : "Kontrola zlyhala", {
      type: "error",
    });
  }, [error, notify]);

  const probes = data?.services ?? [];

  return (
    <ToolShell
      title="Kontrola zdravia služieb"
      eyebrow="AdminService · /api/admin/probe"
      lead="Živé /health, pripravenosť /health/ready a metriky procesu. Obnovuje sa automaticky každých ~20 s a pri návrate na tab."
    >
      <ManualRestartBanner />
      {probes.length === 0 ? (
        isPending ? (
          <AdminSkeleton variant="list" rows={4} />
        ) : (
          <AdminEmptyState title="Zatiaľ prázdne" />
        )
      ) : (
        <ServiceHealthBoard
          services={probes}
          healthyCount={data?.healthyCount ?? 0}
          degradedCount={data?.degradedCount ?? 0}
          unhealthyCount={data?.unhealthyCount ?? 0}
          generatedAt={data?.generatedAt}
          dataUpdatedAt={dataUpdatedAt}
          isFetching={isFetching}
          isAdmin={isAdmin}
          onRefresh={() => void refetch()}
        />
      )}
    </ToolShell>
  );
}
