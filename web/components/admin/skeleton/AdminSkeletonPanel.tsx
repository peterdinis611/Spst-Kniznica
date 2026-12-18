import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type AdminSkeletonPanelProps = {
  rows?: number;
  className?: string;
};

/** Label + value field placeholders for ToolCard / detail panels. */
export function AdminSkeletonPanel({
  rows = 4,
  className,
}: AdminSkeletonPanelProps) {
  return (
    <div className={cn("space-y-3", className)} aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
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
