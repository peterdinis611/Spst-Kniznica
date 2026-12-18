import { Skeleton } from "@/components/ui/skeleton";
import { AdminSkeletonList } from "@/components/admin/skeleton/AdminSkeletonList";
import { AdminSkeletonMetricTiles } from "@/components/admin/skeleton/AdminSkeletonMetricTiles";

type AdminSkeletonDashboardProps = {
  listRows?: number;
};

/** Dashboard body: metric tiles, school-year cards, attention list. */
export function AdminSkeletonDashboard({
  listRows = 4,
}: AdminSkeletonDashboardProps) {
  return (
    <div className="space-y-8">
      <AdminSkeletonMetricTiles count={8} />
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
      <AdminSkeletonList rows={Math.min(listRows, 5)} />
    </div>
  );
}
