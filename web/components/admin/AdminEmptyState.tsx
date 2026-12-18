import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type AdminEmptyStateProps = {
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/** Quiet empty placeholder after skeleton → data miss. */
export function AdminEmptyState({
  title = "Bez dát",
  description,
  action,
  className,
}: AdminEmptyStateProps) {
  return (
    <div
      className={cn(
        "border border-dashed border-rule px-4 py-8 text-center dark:border-white/12",
        className,
      )}
      role="status"
    >
      <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
        Prázdne
      </p>
      <p className="mt-2 font-display text-xl tracking-tight text-ink">{title}</p>
      {description ? (
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}
