import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type AdminSkeletonMetricTilesProps = {
  count?: number;
  className?: string;
};

/** Metric tile grid used by dashboard and shell preload. */
export function AdminSkeletonMetricTiles({
  count = 8,
  className,
}: AdminSkeletonMetricTilesProps) {
  return (
    <div
      className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-4", className)}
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
