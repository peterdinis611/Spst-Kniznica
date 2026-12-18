import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type AdminSkeletonCardsProps = {
  count?: number;
  className?: string;
};

/** Compact stat cards (relations summary, SEO discovery). */
export function AdminSkeletonCards({
  count = 5,
  className,
}: AdminSkeletonCardsProps) {
  return (
    <div
      className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-5", className)}
      aria-hidden
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="border border-rule bg-card/70 p-4 dark:border-white/10 dark:bg-paper-deep/70"
        >
          <Skeleton className="h-2.5 w-16 rounded-none" />
          <Skeleton className="mt-3 h-9 w-14 rounded-none" />
        </div>
      ))}
    </div>
  );
}
