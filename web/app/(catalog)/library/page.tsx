import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { MyLibraryLazy } from "@/components/catalog/MyLibraryLazy";
import { readSessionAccessToken } from "@/lib/auth/session";
import { fetchBookSummaries } from "@/lib/catalog/book-summaries";
import { searchBookingsAction } from "@/lib/bookings";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Moja knižnica",
  description: "Tvoje výpožičky, kalendár termínov, história a čakací zoznam.",
  path: "/library",
  noIndex: true,
  keywords: ["výpožičky", "čakací zoznam"],
});

async function LibraryContent() {
  await connection();
  const token = await readSessionAccessToken();
  if (!token) {
    return <MyLibraryLazy initialBookings={[]} catalog={[]} />;
  }

  const bookingsResult = await searchBookingsAction({ page: 1, pageSize: 24 });
  const bookings = bookingsResult?.data?.items ?? [];
  const catalog = await fetchBookSummaries(bookings.map((item) => item.bookId));

  return (
    <MyLibraryLazy
      initialBookings={bookings}
      catalog={catalog}
    />
  );
}

export default function LibraryPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <Suspense fallback={<CatalogSkeleton rows={4} variant="library" />}>
        <LibraryContent />
      </Suspense>
    </div>
  );
}
