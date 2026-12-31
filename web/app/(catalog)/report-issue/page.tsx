import type { Metadata } from "next";
import { Suspense } from "react";
import { SupportTicketForm } from "@/components/catalog/SupportTicketForm";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Nahlásiť chybu",
  description:
    "Vytvor tiket, ak v SPST Knižnici niečo nefunguje alebo narazíš na problém s prístupnosťou. Admin dostane e-mail s popisom.",
  path: "/report-issue",
  keywords: ["nahlásiť chybu", "tiket", "podpora knižnice"],
});

export default function ReportIssuePage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6 md:px-8 md:py-12">
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">Načítavam formulár…</p>
        }
      >
        <SupportTicketForm />
      </Suspense>
    </div>
  );
}
