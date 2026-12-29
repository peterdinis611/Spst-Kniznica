import { cn } from "@/lib/utils";

type BrandMarkProps = {
  className?: string;
};

/** Open-book brand mark. Fills follow theme tokens so it stays visible on paper and night. */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("size-8 shrink-0 sm:size-9", className)}
      aria-hidden
      focusable="false"
    >
      <rect
        x="3.2"
        y="6.2"
        width="11.2"
        height="19.4"
        rx="0.7"
        fill="color-mix(in srgb, var(--ink) 10%, var(--paper))"
        stroke="var(--ink)"
        strokeWidth="1.45"
      />
      <path
        d="M6 20.6h5.6M6 23.2h3.9"
        stroke="var(--ink)"
        strokeOpacity="0.38"
        strokeWidth="1.2"
        strokeLinecap="square"
      />
      <rect x="14.25" y="5.3" width="3.5" height="21.2" fill="var(--sage)" />
      <rect
        x="17.6"
        y="6.2"
        width="11.2"
        height="19.4"
        rx="0.7"
        fill="color-mix(in srgb, var(--sage) 38%, var(--paper))"
        stroke="var(--ink)"
        strokeWidth="1.45"
      />
      <path
        d="M20.4 20.6h5.6M21.8 23.2h3.9"
        stroke="var(--ink)"
        strokeOpacity="0.32"
        strokeWidth="1.2"
        strokeLinecap="square"
      />
      <circle cx="27.4" cy="26.6" r="2.45" fill="var(--accent)" />
    </svg>
  );
}
