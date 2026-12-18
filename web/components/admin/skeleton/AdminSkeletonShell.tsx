type AdminSkeletonShellProps = {
  brand?: string;
  title?: string;
  lead?: string;
};

/** Full-page brand preload while react-admin boots. */
export function AdminSkeletonShell({
  brand = "SPST Knižnica",
  title = "Správa",
  lead = "Otváram pult, katalóg a poštu.",
}: AdminSkeletonShellProps) {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(var(--grain) 0.7px, transparent 0.7px)",
          backgroundSize: "4px 4px",
        }}
      />
      <div aria-hidden className="relative w-[min(26rem,calc(100%-3rem))]">
        <p className="font-mono text-[10px] tracking-[0.32em] text-sage uppercase">
          {brand}
        </p>
        <div className="mt-5 flex items-stretch gap-4">
          <span className="w-1.5 shrink-0 bg-sage" />
          <div className="min-w-0 py-1">
            <p className="font-display text-[3.25rem] leading-[0.9] tracking-tight">
              {title}
            </p>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">{lead}</p>
          </div>
        </div>
        <div className="relative mt-8 h-px overflow-hidden bg-rule">
          <span className="admin-preload-bar absolute inset-y-0 left-0 w-1/3 bg-ink" />
        </div>
      </div>
    </>
  );
}
