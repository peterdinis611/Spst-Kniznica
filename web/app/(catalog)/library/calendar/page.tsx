import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { LoanCalendarPage } from "@/components/catalog/LoanCalendarPage";
import { readSessionAccessToken } from "@/lib/auth/session";
import { getMyCalendarAction } from "@/lib/bookings";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Kalendár výpožičiek",
  description: "Koľko kníh máš požičaných a kedy ich treba vrátiť.",
  path: "/library/calendar",
  noIndex: true,
  keywords: ["kalendár", "termíny vrátenia"],
});

async function CalendarContent() {
  await connection();
  const token = await readSessionAccessToken();
  if (!token) {
    return <LoanCalendarPage initialCalendar={null} />;
  }

  const result = await getMyCalendarAction({});
  return <LoanCalendarPage initialCalendar={result?.data ?? null} />;
}

export default function LibraryCalendarPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <Suspense fallback={<CatalogSkeleton rows={4} variant="library" />}>
        <CalendarContent />
      </Suspense>
    </div>
  );
}
