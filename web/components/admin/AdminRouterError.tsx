"use client";

import { isRouteErrorResponse, useRouteError } from "react-router-dom";
import { AppCrashPanel } from "@/components/routing/AppCrashPanel";

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (isRouteErrorResponse(error)) {
    return new Error(
      error.statusText || `Admin route ${error.status}`,
    );
  }
  if (typeof error === "string" && error.trim()) return new Error(error);
  return new Error("Neočakávaná chyba správy");
}

export function AdminRouterError() {
  const routeError = useRouteError();
  const error = toError(routeError);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <AppCrashPanel
        error={error}
        title="Správa sa zasekla"
        description="Admin router zachytil pád mimo bežného layoutu. Obnov stránku, alebo sa vráť na prehľad."
        homeHref="/admin"
        homeLabel="Prehľad správy"
        onRetry={() => window.location.reload()}
        reportSource="admin"
      />
    </div>
  );
}
