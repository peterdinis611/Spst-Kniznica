"use client";

import { useEffect } from "react";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { reportClientError } from "@/lib/ops/report-client-error";
import { statusFromRouteError } from "@/lib/ops/route-error-status";

type RouteErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  description?: string;
  homeHref?: string;
};

export function RouteError({
  error,
  reset,
  title,
  description,
  homeHref,
}: RouteErrorProps) {
  const code = statusFromRouteError(error);
  const crashCopy = code === 500;

  useEffect(() => {
    if (code !== 500) return;
    console.error("[route-error]", error.digest ?? error.name, error.message);
    const path =
      typeof window === "undefined" ? undefined : window.location.pathname;
    reportClientError({
      message: error.message || "Neočakávaná chyba stránky",
      path,
      digest: error.digest,
      name: error.name,
      source: path?.startsWith("/admin") ? "admin" : "web",
    });
  }, [error, code]);

  return (
    <HttpStatusPageShell>
      <HttpStatusPanel
        code={code}
        title={crashCopy ? title : undefined}
        description={crashCopy ? description : undefined}
        homeHref={homeHref}
        onRetry={reset}
        retryLabel="Skúsiť znova"
      />
    </HttpStatusPageShell>
  );
}
