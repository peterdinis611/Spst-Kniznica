import { Suspense } from "react";
import { connection } from "next/server";
import { BrowseGenres } from "@/components/landing/BrowseGenres";
import { ColorStair } from "@/components/landing/ColorStair";
import { FaqSection } from "@/components/landing/FaqSection";
import { HeroSection } from "@/components/landing/HeroSection";
import { HowToUse } from "@/components/landing/HowToUse";
import { TrendingBooks } from "@/components/landing/TrendingBooks";
import { toCarouselBooks } from "@/lib/catalog";
import {
  searchBooksAction,
  searchCategoriesAction,
} from "@/lib/catalog/actions";

async function CatalogDrivenSections() {
  await connection();
  const [booksResult, categoriesResult] = await Promise.all([
    searchBooksAction({ page: 1, pageSize: 12 }),
    searchCategoriesAction({ page: 1, pageSize: 20 }),
  ]);

  const catalogBooks = booksResult?.data?.items ?? [];
  const categories = categoriesResult?.data?.items ?? [];
  const carouselBooks = toCarouselBooks(catalogBooks);

  return (
    <>
      <HeroSection books={carouselBooks} />
      <ColorStair />
      <TrendingBooks books={carouselBooks} />
      <BrowseGenres categories={categories} books={catalogBooks} />
    </>
  );
}

function CatalogSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 md:px-8"
      aria-hidden
    >
      <div className="h-48 animate-pulse bg-paper-deep/80" />
      <div className="mt-10 h-3 w-full bg-stair-1/40" />
      <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="aspect-[2/3] animate-pulse bg-paper-deep" />
        ))}
      </div>
    </div>
  );
}

export function LandingContent() {
  return (
    <>
      <Suspense fallback={<CatalogSkeleton />}>
        <CatalogDrivenSections />
      </Suspense>
      <HowToUse />
      <FaqSection />
    </>
  );
}
