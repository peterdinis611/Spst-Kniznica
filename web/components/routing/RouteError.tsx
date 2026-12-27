"use client";

import { AppCrashPanel } from "@/components/routing/AppCrashPanel";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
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

  if (code === 500) {
    const admin =
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/admin");
    return (
      <AppCrashPanel
        error={error}
        title={title}
        description={description}
        homeHref={homeHref ?? (admin ? "/admin" : "/")}
        homeLabel={homeHref || admin ? "Späť" : "Domov"}
        onRetry={reset}
        reportSource={admin ? "admin" : "web"}
      />
    );
  }

  return (
    <HttpStatusPageShell>
      <HttpStatusPanel
        code={code}
        homeHref={homeHref}
        onRetry={reset}
        retryLabel="Skúsiť znova"
      />
    </HttpStatusPageShell>
  );
}
