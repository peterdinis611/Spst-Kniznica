"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAction } from "next-safe-action/hooks";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "@/components/icons";
import { SignInRequiredNotice } from "@/components/auth/NotAuthorizedNotice";
import { useAuth } from "@/components/auth/AuthProvider";
import { CatalogBreadcrumb } from "@/components/catalog/CatalogBreadcrumb";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { LoanCalendar } from "@/components/catalog/LoanCalendar";
import { resolveActionAccessToken } from "@/lib/auth/access-token";
import { getLoanPolicyAction, getMyCalendarAction } from "@/lib/bookings";
import type { ReaderCalendar } from "@/lib/bookings/calendar";
import { Button } from "@/components/ui/button";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export function LoanCalendarPage({
  initialCalendar,
}: {
  initialCalendar: ReaderCalendar | null;
}) {
  const { user, getAccessToken, ready, entraEnabled } = useAuth();
  const reduceMotion = useReducedMotion();
  const [motionReady, setMotionReady] = useState(false);
  const [calendar, setCalendar] = useState<ReaderCalendar | null>(initialCalendar);
  const [error, setError] = useState<string | null>(null);
  const load = useAction(getMyCalendarAction);
  const loadPolicy = useAction(getLoanPolicyAction);
  const [openingHours, setOpeningHours] = useState<string | null>(null);

  async function refresh() {
    const accessToken = await resolveActionAccessToken({
      entraEnabled,
      getAccessToken,
    });
    const result = await load.executeAsync({ accessToken });
    if (result?.data) {
      setCalendar(result.data);
      setError(null);
    } else if (result?.serverError) {
      setError(result.serverError);
    }
  }

  useEffect(() => {
    setMotionReady(true);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload calendar when auth inputs change
  useEffect(() => {
    if (!user?.isAuthenticated) return;
    void refresh();
    void (async () => {
      const policy = await loadPolicy.executeAsync({});
      if (policy?.data?.openingHours) setOpeningHours(policy.data.openingHours);
    })();
  }, [user?.isAuthenticated, entraEnabled, getAccessToken]);

  if (!ready) {
    return <CatalogSkeleton rows={4} variant="library" />;
  }

  if (!user?.isAuthenticated) {
    return (
      <SignInRequiredNotice
        eyebrow="Kalendár výpožičiek"
        title="Prihlásenie je povinné"
        description="Prihlás sa, aby si videl svoje požičané knihy a termíny vrátenia."
      />
    );
  }

  return (
    <motion.div
      initial={!motionReady || reduceMotion ? false : { opacity: 0, y: 18 }}
      animate={!motionReady || reduceMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.65, ease: EASE_OUT }}
    >
      <CatalogBreadcrumb
        items={[
          { label: "Katalóg", href: "/books" },
          { label: "Moja knižnica", href: "/library" },
          { label: "Kalendár" },
        ]}
      />

      <header className="mt-4 border-b border-rule pb-8 dark:border-white/10">
        <p className="font-mono text-[10px] tracking-[0.22em] text-sage uppercase">
          Osobný kalendár
        </p>
        <h1 className="mt-3 font-display text-[clamp(2.4rem,6vw,4.4rem)] leading-[0.95] tracking-tight text-ink">
          Kedy vrátiť
          <span className="text-accent">.</span>
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Počet požičaných kníh a dni, kedy ich treba priniesť späť. Kalendár
          ukazuje len tvoje otvorené lístky.
        </p>
      </header>

      {error ? (
        <p className="mt-4 text-sm text-stair-2" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-8">
        {calendar ? (
          <LoanCalendar
            calendar={calendar}
            openingHours={openingHours}
            onChanged={() => void refresh()}
          />
        ) : (
          <CatalogSkeleton rows={3} variant="library" />
        )}
      </div>

      <div className="mt-6">
        <Button
          variant="outline"
          render={<Link href="/library" prefetch="navigation" />}
          className="rounded-none"
        >
          Späť do knižnice
          <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>
    </motion.div>
  );
}
