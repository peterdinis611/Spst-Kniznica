import Link from "next/link";
import { MainContent } from "@/components/a11y/MainContent";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { siteConfig } from "@/lib/site";

export function CatalogShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-full flex-1 flex-col overflow-x-hidden bg-paper">
      <SiteHeader />
      <MainContent className="relative z-10 flex min-w-0 flex-1 flex-col">
        {children}
      </MainContent>
      <p className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-8 text-xs text-muted-foreground sm:px-6 md:px-8">
        IČO {siteConfig.ico}
        <span className="mx-2 text-rule" aria-hidden>
          ·
        </span>
        <Link
          href="/contact"
          className="font-medium text-ink underline decoration-rule underline-offset-4 transition hover:text-sage"
        >
          Kontakt
        </Link>
        <span className="mx-2 text-rule" aria-hidden>
          ·
        </span>
        <Link
          href="/privacy"
          className="font-medium text-ink underline decoration-rule underline-offset-4 transition hover:text-sage"
        >
          Ochrana údajov
        </Link>
        <span className="mx-2 text-rule" aria-hidden>
          ·
        </span>
        <Link
          href="/cookies"
          className="font-medium text-ink underline decoration-rule underline-offset-4 transition hover:text-sage"
        >
          Cookies
        </Link>
        <span className="mx-2 text-rule" aria-hidden>
          ·
        </span>
        <Link
          href="/accessibility"
          className="font-medium text-ink underline decoration-rule underline-offset-4 transition hover:text-sage"
        >
          Prístupnosť
        </Link>
        <span className="mx-2 text-rule" aria-hidden>
          ·
        </span>
        <Link
          href="/en"
          className="font-medium text-ink underline decoration-rule underline-offset-4 transition hover:text-sage"
        >
          English
        </Link>
        <span className="mx-2 text-rule" aria-hidden>
          ·
        </span>
        <Link
          href="/usage-rules"
          className="font-medium text-ink underline decoration-rule underline-offset-4 transition hover:text-sage"
        >
          Pravidlá používania
        </Link>
        <span className="mx-2 text-rule" aria-hidden>
          ·
        </span>
        Niečo nefunguje?{" "}
        <Link
          href="/report-issue"
          className="font-medium text-ink underline decoration-rule underline-offset-4 transition hover:text-sage"
        >
          Nahlásiť chybu
        </Link>
      </p>
    </div>
  );
}
