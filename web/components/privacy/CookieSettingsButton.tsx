"use client";

export function CookieSettingsButton({
  label = "Zmeniť voľbu cookies",
}: {
  label?: string;
}) {
  return (
    <button
      type="button"
      className="inline-flex border border-ink bg-paper px-4 py-2 text-sm font-semibold text-ink transition hover:bg-ink hover:text-paper"
      onClick={() => {
        window.dispatchEvent(new Event("spst:consent-open"));
      }}
    >
      {label}
    </button>
  );
}
