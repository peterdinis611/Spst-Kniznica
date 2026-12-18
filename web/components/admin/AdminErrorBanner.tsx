import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type AdminErrorBannerProps = {
  message: string;
  action?: ReactNode;
  className?: string;
};

/** Shared error strip for admin tools / dashboard. */
export function AdminErrorBanner({
  message,
  action,
  className,
}: AdminErrorBannerProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300",
        className,
      )}
      role="alert"
    >
      <p className="min-w-0">{message}</p>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
