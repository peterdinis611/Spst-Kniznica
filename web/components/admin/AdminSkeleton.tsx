import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type AdminSkeletonVariant = "shell" | "dashboard" | "panel" | "list" | "cards";

type AdminSkeletonProps = {
  variant?: AdminSkeletonVariant;
  rows?: number;
  className?: string;
  label?: string;
};

function PanelFields({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="space-y-1.5">
          <Skeleton className="h-2.5 w-16 rounded-none" />
          <Skeleton
            className={cn(
              "h-4 rounded-none",
              i % 2 === 0 ? "w-[72%]" : "w-[55%]",
            )}
          />
        </div>
      ))}
    </div>
  );
}

function MetricTiles({ count = 8 }: { count?: number }) {
  return (
    <div
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      aria-hidden
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="border border-rule bg-card/70 px-4 py-4 dark:border-white/10 dark:bg-paper-deep/70"
        >
          <Skeleton className="h-2.5 w-20 rounded-none" />
          <Skeleton className="mt-3 h-9 w-16 rounded-none" />
        </div>
      ))}
    </div>
  );
}

function ListRows({ rows }: { rows: number }) {
  return (
    <ul
      className="divide-y divide-rule border border-rule dark:divide-white/10 dark:border-white/10"
      aria-hidden
    >
      {Array.from({ length: rows }, (_, i) => (
        <li
          key={i}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-5 w-[40%] max-w-xs rounded-none" />
            <Skeleton className="h-3 w-[55%] max-w-sm rounded-none" />
          </div>
          <Skeleton className="h-3 w-14 rounded-none" />
        </li>
      ))}
    </ul>
  );
}

export function AdminSkeleton({
  variant = "panel",
  rows = 4,
  className,
  label,
}: AdminSkeletonProps) {
  const resolvedLabel =
    label ??
    (variant === "shell"
      ? "Načítavam admin…"
      : variant === "dashboard"
        ? "Kontrolujem služby…"
        : "Načítavam…");

  if (variant === "shell") {
    return (
      <div
        className={cn(
          "admin-shell flex min-h-screen bg-paper text-ink",
          className,
        )}
        role="status"
        aria-busy="true"
        aria-live="polite"
        aria-label={resolvedLabel.replace("…", "")}
      >
        <span className="sr-only">{resolvedLabel}</span>
        <aside
          className="hidden w-56 shrink-0 border-r border-rule bg-paper-deep/40 p-4 md:block dark:border-white/10"
          aria-hidden
        >
          <Skeleton className="h-3 w-24 rounded-none" />
          <Skeleton className="mt-4 h-8 w-36 rounded-none" />
          <div className="mt-10 space-y-3">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton
                key={i}
                className={cn(
                  "h-8 rounded-none",
                  i % 3 === 0 ? "w-[85%]" : "w-full",
                )}
              />
            ))}
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col" aria-hidden>
          <div className="flex h-14 items-center justify-between border-b border-rule px-4 md:px-8 dark:border-white/10">
            <Skeleton className="h-4 w-28 rounded-none" />
            <Skeleton className="size-8 rounded-none" />
          </div>
          <div className="mx-auto w-full max-w-6xl space-y-8 p-4 md:p-8">
            <div>
              <Skeleton className="h-2.5 w-28 rounded-none" />
              <Skeleton className="mt-3 h-12 w-72 max-w-full rounded-none" />
              <Skeleton className="mt-3 h-4 w-full max-w-md rounded-none" />
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-8 w-24 rounded-none" />
              ))}
            </div>
            <MetricTiles count={8} />
            <div className="grid gap-3 lg:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <div
                  key={i}
                  className="border border-rule bg-card/70 px-4 py-4 dark:border-white/10 dark:bg-paper-deep/70"
                >
                  <Skeleton className="h-2.5 w-28 rounded-none" />
                  <Skeleton className="mt-4 h-8 w-20 rounded-none" />
                  <div className="mt-5 space-y-3">
                    <Skeleton className="h-3 w-full rounded-none" />
                    <Skeleton className="h-3 w-[80%] rounded-none" />
                    <Skeleton className="h-3 w-[65%] rounded-none" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "dashboard") {
    return (
      <div
        className={cn("space-y-8", className)}
        role="status"
        aria-busy="true"
        aria-live="polite"
        aria-label={resolvedLabel.replace("…", "")}
      >
        <span className="sr-only">{resolvedLabel}</span>
        <MetricTiles count={8} />
        <div className="grid gap-3 lg:grid-cols-3" aria-hidden>
          {Array.from({ length: 3 }, (_, i) => (
            <div
              key={i}
              className="border border-rule bg-card/70 px-4 py-4 dark:border-white/10 dark:bg-paper-deep/70"
            >
              <Skeleton className="h-2.5 w-28 rounded-none" />
              <Skeleton className="mt-4 h-8 w-20 rounded-none" />
              <div className="mt-5 space-y-3">
                <Skeleton className="h-3 w-full rounded-none" />
                <Skeleton className="h-3 w-[80%] rounded-none" />
                <Skeleton className="h-3 w-[65%] rounded-none" />
              </div>
            </div>
          ))}
        </div>
        <ListRows rows={Math.min(rows, 5)} />
      </div>
    );
  }

  if (variant === "list") {
    return (
      <div
        className={cn(className)}
        role="status"
        aria-busy="true"
        aria-live="polite"
        aria-label={resolvedLabel.replace("…", "")}
      >
        <span className="sr-only">{resolvedLabel}</span>
        <ListRows rows={rows} />
      </div>
    );
  }

  if (variant === "cards") {
    return (
      <div
        className={cn(
          "grid gap-3 sm:grid-cols-2 lg:grid-cols-5",
          className,
        )}
        role="status"
        aria-busy="true"
        aria-live="polite"
        aria-label={resolvedLabel.replace("…", "")}
      >
        <span className="sr-only">{resolvedLabel}</span>
        {Array.from({ length: rows === 4 ? 5 : rows }, (_, i) => (
          <div
            key={i}
            className="border border-rule bg-card/70 p-4 dark:border-white/10 dark:bg-paper-deep/70"
            aria-hidden
          >
            <Skeleton className="h-2.5 w-16 rounded-none" />
            <Skeleton className="mt-3 h-9 w-14 rounded-none" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(className)}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={resolvedLabel.replace("…", "")}
    >
      <span className="sr-only">{resolvedLabel}</span>
      <PanelFields count={rows} />
    </div>
  );
}
