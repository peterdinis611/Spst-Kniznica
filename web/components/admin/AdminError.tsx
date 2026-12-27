"use client";

import type { ErrorProps } from "react-admin";
import { AppCrashPanel } from "@/components/routing/AppCrashPanel";

export function AdminError({ error }: ErrorProps) {
  return (
    <AppCrashPanel
      error={error}
      title="Správa sa zasekla"
      description="Táto časť adminu spadla pri vykresľovaní. Skús obnoviť pohľad, alebo sa vráť na prehľad."
      homeHref="/admin"
      homeLabel="Prehľad správy"
      onRetry={() => window.location.reload()}
      reportSource="admin"
    />
  );
}
