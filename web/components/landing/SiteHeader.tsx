"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, KeyRound, LogIn, Menu, Sparkles, X } from "@/components/icons";
import { useAbility } from "@/components/auth/AbilityProvider";
import { useAuth } from "@/components/auth/AuthProvider";
import { AuthNavCluster } from "@/components/auth/AuthNavCluster";
import { BrandLogo } from "@/components/brand-logo";
import { BrandMark } from "@/components/brand-mark";
import { useHydrated } from "@/hooks/use-hydrated";
import { AppTourTrigger } from "@/components/onboarding/AppTourTrigger";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { startAppTour } from "@/lib/tour/app-tour";
import { resolveUserDisplayName } from "@/lib/auth/display-name";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { DotGridOverlay } from "@/components/styled/primitives";
import { cn } from "@/lib/utils";
import styled from "styled-components";

const HeaderBar = styled.header<{ $landing?: boolean; $scrolled?: boolean }>`
  position: ${(p) => (p.$landing ? "sticky" : "relative")};
  top: ${(p) => (p.$landing ? "0" : "auto")};
  z-index: ${(p) => (p.$landing ? 40 : 20)};
  display: flex;
  width: 100%;
  max-width: ${(p) => (p.$landing ? "none" : "72rem")};
  margin-inline: ${(p) => (p.$landing ? "0" : "auto")};
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: ${(p) => (p.$landing ? "0.85rem 1.25rem" : "1.25rem 1rem")};
  background: ${(p) =>
    p.$landing
      ? p.$scrolled
        ? "color-mix(in srgb, var(--paper) 86%, transparent)"
        : "color-mix(in srgb, var(--paper) 62%, transparent)"
      : "transparent"};
  backdrop-filter: ${(p) =>
    p.$landing
      ? p.$scrolled
        ? "blur(28px) saturate(180%)"
        : "blur(18px) saturate(160%)"
      : "none"};
  -webkit-backdrop-filter: ${(p) =>
    p.$landing
      ? p.$scrolled
        ? "blur(28px) saturate(180%)"
        : "blur(18px) saturate(160%)"
      : "none"};
  box-shadow: ${(p) =>
    p.$landing && p.$scrolled
      ? "0 12px 32px color-mix(in srgb, var(--ink) 7%, transparent)"
      : "none"};
  transition: background 180ms ease, box-shadow 180ms ease;

  @media (min-width: 640px) {
    gap: 1rem;
    padding-inline: ${(p) => (p.$landing ? "1.75rem" : "1.5rem")};
  }

  @media (min-width: 768px) {
    padding-inline: ${(p) =>
      p.$landing ? "max(2rem, calc((100% - 72rem) / 2 + 2rem))" : "2rem"};
    padding-block: ${(p) => (p.$landing ? "0.95rem" : "1.75rem")};
  }

  @media (prefers-reduced-transparency: reduce) {
    background: ${(p) => (p.$landing ? "var(--paper)" : "transparent")};
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  @media (prefers-contrast: more) {
    background: ${(p) => (p.$landing ? "var(--paper)" : "transparent")};
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    box-shadow: ${(p) =>
      p.$landing ? "inset 0 -1px 0 var(--ink)" : "none"};
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const BrandSlot = styled.div`
  flex-shrink: 0;
  min-width: 0;
`;

const DesktopNavSlot = styled.div`
  display: none;
  min-width: 0;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  overflow-x: auto;

  @media (min-width: 1280px) {
    display: flex;
  }

  & a {
    flex-shrink: 0;
  }
`;

const ActionsCluster = styled.div`
  position: relative;
  z-index: 10;
  display: flex;
  flex-shrink: 0;
  margin-left: auto;
  align-items: center;
  gap: 0.35rem;

  @media (min-width: 640px) {
    gap: 0.5rem;
  }
`;

const MenuTriggerButton = styled(Button)`
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 999px;

  @media (min-width: 1280px) {
    display: none;
  }
`;

const links = [
  {
    href: "/",
    label: "Domov",
    note: "Úvod a fond",
    isActive: (pathname: string) => pathname === "/",
  },
  {
    href: "/books",
    label: "Katalóg",
    note: "Tituly a exempláre",
    isActive: (pathname: string) =>
      pathname === "/books" || pathname.startsWith("/books/"),
  },
  {
    href: "/authors",
    label: "Autori",
    note: "Mená z fondu",
    isActive: (pathname: string) => pathname.startsWith("/authors"),
  },
  {
    href: "/categories",
    label: "Kategórie",
    note: "Tematické rady",
    isActive: (pathname: string) => pathname.startsWith("/categories"),
  },
  {
    href: "/library",
    label: "Moja knižnica",
    note: "Moje lístky a termíny",
    isActive: (pathname: string) => pathname.startsWith("/library"),
  },
  {
    href: "/bookings",
    label: "Výpožičky",
    note: "Výpožičný pult",
    isActive: (pathname: string) =>
      pathname.startsWith("/bookings") || pathname.startsWith("/desk"),
  },
] as const;

function isAuthGatedLink(href: string) {
  return href === "/bookings" || href === "/library";
}

function DesktopNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const ability = useAbility();
  const hydrated = useHydrated();
  const visibleLinks = links.filter((link) => {
    if (isAuthGatedLink(link.href)) {
      return hydrated && ability.can("access", "BookingsPage");
    }
    return true;
  });

  return (
    <nav className={className} data-tour="nav" aria-label="Hlavná navigácia">
      {visibleLinks.map((link) => {
        const active = link.isActive(pathname);
        return (
          <Link
            key={link.href}
            href={link.href}
            prefetch="navigation"
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative text-sm font-medium tracking-wide transition",
              active
                ? "text-ink after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-full after:bg-accent"
                : "text-ink/60 hover:text-ink",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileNav({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const ability = useAbility();
  const hydrated = useHydrated();
  const visibleLinks = links.filter((link) => {
    if (isAuthGatedLink(link.href)) {
      return hydrated && ability.can("access", "BookingsPage");
    }
    return true;
  });

  return (
    <nav className="mt-2 flex flex-1 flex-col" aria-label="Mobilné menu">
      <p className="px-5 font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
        Obsah
      </p>
      <ul className="mt-4 border-y border-rule">
        {visibleLinks.map((link, index) => {
          const active = link.isActive(pathname);
          const n = String(index + 1).padStart(2, "0");
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                prefetch="navigation"
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-baseline gap-4 px-5 py-4 transition",
                  "border-b border-rule last:border-b-0",
                  active
                    ? "bg-accent text-accent-foreground"
                    : "hover:bg-paper-deep",
                )}
              >
                <span
                  className={cn(
                    "w-8 shrink-0 font-mono text-[11px] tracking-[0.16em]",
                    active
                      ? "text-accent-foreground/55"
                      : "text-muted-foreground",
                  )}
                >
                  {n}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block font-display text-[1.65rem] leading-none tracking-tight",
                      active ? "text-accent-foreground" : "text-ink",
                    )}
                  >
                    {link.label}
                  </span>
                  <span
                    className={cn(
                      "mt-1.5 block text-xs tracking-wide",
                      active
                        ? "text-accent-foreground/60"
                        : "text-muted-foreground",
                    )}
                  >
                    {link.note}
                  </span>
                </span>
                <ArrowRight
                  className={cn(
                    "mt-1 size-4 shrink-0 transition group-hover:translate-x-0.5",
                    active ? "text-accent-foreground" : "text-ink/35",
                  )}
                  strokeWidth={1.8}
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const hydrated = useHydrated();
  const { ready, user, account } = useAuth();
  const authenticated = Boolean(hydrated && ready && user?.isAuthenticated);
  const displayName = resolveUserDisplayName(user, account);
  const landing = pathname === "/";
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!landing) {
      setScrolled(false);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [landing]);

  return (
    <HeaderBar
      role="banner"
      $landing={landing}
      $scrolled={landing && scrolled}
      className={landing ? undefined : "reveal"}
    >
      <BrandSlot>
        <BrandLogo />
      </BrandSlot>

      <DesktopNavSlot as={DesktopNav} />

      <ActionsCluster>
        <AppTourTrigger />
        <ThemeToggle />
        <AuthNavCluster />

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <MenuTriggerButton
                variant="outline"
                size="icon"
                data-tour="mobile-menu"
                className="apple-press border-rule text-ink"
                aria-label={open ? "Zavrieť menu" : "Otvoriť menu"}
                aria-expanded={open}
                aria-controls="mobile-nav-sheet"
              />
            }
          >
            <Menu className="size-4" aria-hidden />
          </SheetTrigger>
          <SheetContent
            id="mobile-nav-sheet"
            side="right"
            showCloseButton={false}
            className="w-[min(100%,22rem)] gap-0 border-l border-rule bg-paper p-0 shadow-[-18px_0_40px_rgba(0,0,0,0.18)] dark:shadow-[-18px_0_40px_rgba(0,0,0,0.55)]"
          >
            <DotGridOverlay
              aria-hidden
              $size="14px 14px"
              className="pointer-events-none absolute inset-0 opacity-[0.035] dark:opacity-[0.05]"
            />

            <SheetHeader className="relative border-b border-rule px-5 py-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <SheetTitle className="flex items-center gap-2.5 font-display text-2xl tracking-tight text-ink">
                    <BrandMark className="size-8" />
                    <span className="whitespace-nowrap">
                      SPST Knižnica
                      <span className="text-accent">.</span>
                    </span>
                  </SheetTitle>
                  <SheetDescription className="mt-1 text-xs tracking-[0.14em] text-muted-foreground uppercase">
                    Školský fond
                  </SheetDescription>
                </div>
                <SheetClose
                  render={
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-9 shrink-0 rounded-full border-rule"
                      aria-label="Zavrieť menu"
                    />
                  }
                >
                  <X className="size-4" strokeWidth={1.8} aria-hidden />
                </SheetClose>
              </div>
            </SheetHeader>

            <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
              <MobileNav onNavigate={() => setOpen(false)} />

              <div className="mt-auto space-y-2.5 border-t border-rule p-4 sm:p-5">
                {authenticated ? (
                  <Link
                    href="/login"
                    prefetch="navigation"
                    onClick={() => setOpen(false)}
                    className="split-cta group w-full border border-ink bg-paper text-ink transition hover:-translate-y-0.5"
                  >
                    <span className="flex min-w-0 flex-col justify-center gap-0.5 px-4 py-3 text-left">
                      <span className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                        Účet
                      </span>
                      <span className="truncate text-sm font-semibold tracking-wide">
                        {displayName || "Môj účet"}
                      </span>
                    </span>
                    <span className="flex items-center justify-center bg-ink px-3.5 text-paper transition group-hover:bg-accent group-hover:text-accent-foreground">
                      <KeyRound
                        className="size-4"
                        strokeWidth={1.8}
                        aria-hidden
                      />
                    </span>
                  </Link>
                ) : (
                  <Link
                    href="/login"
                    prefetch="navigation"
                    onClick={() => setOpen(false)}
                    className="split-cta group w-full border border-ink bg-paper text-ink transition hover:-translate-y-0.5"
                  >
                    <span className="flex items-center px-4 py-3.5 text-sm font-semibold tracking-wide">
                      Prihlásiť sa
                    </span>
                    <span className="flex items-center justify-center bg-ink px-3.5 text-paper transition group-hover:bg-accent group-hover:text-accent-foreground">
                      <LogIn
                        className="size-4"
                        strokeWidth={1.8}
                        aria-hidden
                      />
                    </span>
                  </Link>
                )}
                <Link
                  href="/report-issue"
                  prefetch="navigation"
                  onClick={() => setOpen(false)}
                  className="inline-flex h-11 items-center justify-center border border-rule px-3 text-sm font-medium text-ink transition hover:border-accent"
                >
                  Nahlásiť chybu
                </Link>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 rounded-none border-ink"
                    onClick={() => {
                      setOpen(false);
                      window.setTimeout(() => void startAppTour(), 240);
                    }}
                  >
                    <Sparkles className="size-3.5 text-sage" aria-hidden />
                    Tour
                  </Button>
                  <Button
                    variant="outline"
                    className="h-11 rounded-none border-ink"
                    render={<Link href="/books" prefetch="navigation" />}
                    onClick={() => setOpen(false)}
                  >
                    Katalóg
                    <ArrowRight
                      className="size-3.5"
                      strokeWidth={1.8}
                      aria-hidden
                    />
                  </Button>
                </div>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </ActionsCluster>
    </HeaderBar>
  );
}
