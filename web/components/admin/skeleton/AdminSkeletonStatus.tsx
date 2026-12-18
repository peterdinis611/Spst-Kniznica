import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type AdminSkeletonStatusProps = {
  label: string;
  className?: string;
  children: ReactNode;
};

/** Accessible busy wrapper shared by all admin skeleton variants. */
export function AdminSkeletonStatus({
  label,
  className,
  children,
}: AdminSkeletonStatusProps) {
  return (
    <div
      className={cn(className)}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label.replace("…", "")}
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
