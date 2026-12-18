import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type AdminSkeletonListProps = {
  rows?: number;
  className?: string;
};

/** Bordered list rows for desk / health / services loading. */
export function AdminSkeletonList({
  rows = 4,
  className,
}: AdminSkeletonListProps) {
  return (
    <ul
      className={cn(
        "divide-y divide-rule border border-rule dark:divide-white/10 dark:border-white/10",
        className,
      )}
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
