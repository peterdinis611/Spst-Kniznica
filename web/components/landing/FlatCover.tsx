import { AccentFill, AccentGradient } from "@/components/styled/primitives";
import { cn } from "@/lib/utils";

type FlatCoverProps = {
  title: string;
  author?: string;
  accent: string;
  secondary?: string;
  className?: string;
};

export function FlatCover({
  title,
  author,
  accent,
  secondary = "#F7F7F7",
  className,
}: FlatCoverProps) {
  return (
    <AccentGradient
      $from={accent}
      $to={shade(accent, -28)}
      className={cn(
        "@container relative flex aspect-[2/3] w-full flex-col justify-between overflow-hidden p-[9%] text-white shadow-[8px_12px_0_rgba(11,11,11,0.12)]",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-[6.5%] bottom-[18%] border border-white/25"
      />
      <p className="relative line-clamp-5 font-display text-[clamp(0.68rem,12.5cqw,1.2rem)] leading-[1.15] break-words hyphens-auto">
        {title}
      </p>
      {author ? (
        <p className="relative line-clamp-2 text-[clamp(0.48rem,6.2cqw,0.62rem)] leading-snug tracking-[0.08em] break-words uppercase opacity-80">
          {author}
        </p>
      ) : (
        <AccentFill
          aria-hidden
          $color={secondary}
          className="relative mt-auto h-8 w-8 rounded-full"
        />
      )}
    </AccentGradient>
  );
}

function shade(hex: string, amount: number): string {
  const value = hex.replace("#", "");
  const num = Number.parseInt(value, 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
