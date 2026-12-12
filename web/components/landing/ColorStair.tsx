export function ColorStair() {
  return (
    <div aria-hidden className="relative z-10 w-full overflow-hidden">
      <svg
        viewBox="0 0 1440 96"
        className="block h-16 w-full sm:h-20 md:h-24"
        preserveAspectRatio="none"
        role="presentation"
      >
        <path fill="var(--paper)" d="M0 0h288v96H0z" />
        <path fill="var(--stair-1)" d="M288 24h288v72H288z" />
        <path fill="var(--stair-2)" d="M576 40h288v56H576z" />
        <path fill="var(--stair-3)" d="M864 56h288v40H864z" />
        <path fill="var(--stair-4)" d="M1152 72h288v24H1152z" />
      </svg>
    </div>
  );
}
