"use client";

import type { ErrorInfo } from "react";
import { AppCrashPanel } from "@/components/routing/AppCrashPanel";

type AdminErrorProps = {
  error: Error;
  errorInfo?: ErrorInfo;
  resetErrorBoundary: (...args: unknown[]) => void;
};

export function AdminError({ error, resetErrorBoundary }: AdminErrorProps) {
  return (
    <AppCrashPanel
      error={error}
      title="Správa sa zasekla"
      description="Táto časť adminu spadla pri vykresľovaní. Skús obnoviť pohľad, alebo sa vráť na prehľad."
      homeHref="/admin"
      homeLabel="Prehľad správy"
      onRetry={() => resetErrorBoundary()}
      reportSource="admin"
    />
  );
}
