import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  href?: string;
  className?: string;
  showDot?: boolean;
};

export function BrandLogo({
  href = "/",
  className,
  showDot = true,
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      prefetch="navigation"
      data-tour="brand"
      aria-label="SPST Knižnica — domov"
      className={cn(
        "inline-flex items-center gap-2 text-[0.95rem] font-semibold tracking-tight text-ink min-[380px]:text-[1.05rem] sm:gap-2.5 sm:text-lg",
        className,
      )}
    >
      <BrandMark />
      <span>
        SPST Knižnica
        {showDot ? <span className="text-accent" aria-hidden>.</span> : null}
      </span>
    </Link>
  );
}
