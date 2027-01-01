import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { BooksCatalog } from "@/components/catalog/BooksCatalog";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  searchAuthorsAction,
  searchBooksAction,
  searchCategoriesAction,
} from "@/lib/catalog/actions";
import { shelfZonesFromShelfCodes } from "@/lib/catalog/catalog-url";
import { requireCatalogActionData } from "@/lib/catalog/require-action-data";
import {
  BOOKS_FILTER_QUERY_KEYS,
  catalogSearchParamsAreFiltered,
} from "@/lib/seo/catalog-query-index";
import { breadcrumbJsonLd, listCollectionJsonLd } from "@/lib/seo/json-ld";
import { buildPageMetadata } from "@/lib/seo/metadata";

type BooksPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  searchParams,
}: BooksPageProps): Promise<Metadata> {
  const params = await searchParams;
  const filtered = catalogSearchParamsAreFiltered(
    params,
    BOOKS_FILTER_QUERY_KEYS,
  );

  return buildPageMetadata({
    title: "Knižný fond",
    description:
      "Prehľadajte školský knižný fond SPŠT Bardejov — tituly, autori, kategórie, dostupnosť exemplárov a umiestnenie v trakte.",
    path: "/books",
    keywords: [
      "knižný fond",
      "katalóg kníh",
      "vyhľadávanie kníh",
      "dostupnosť kníh",
    ],
    noIndex: filtered,
  });
}

async function BooksPageContent() {
  await connection();
  const [booksResult, categoriesResult, authorsResult] = await Promise.all([
    searchBooksAction({ page: 1, pageSize: 24 }),
    searchCategoriesAction({ page: 1, pageSize: 40 }),
    searchAuthorsAction({ page: 1, pageSize: 40 }),
  ]);

  const booksPage = requireCatalogActionData(
    booksResult,
    "Katalóg kníh sa nepodarilo načítať.",
  );
  const books = booksPage.items;
  const categories = requireCatalogActionData(
    categoriesResult,
    "Kategórie sa nepodarilo načítať.",
  ).items;
  const authors = requireCatalogActionData(
    authorsResult,
    "Autorov sa nepodarilo načítať.",
  ).items;
  const shelfZones = shelfZonesFromShelfCodes(
    books.map((book) => book.shelfLocation),
  );

  const catalogDescription =
    "Prehľadajte školský knižný fond SPŠT Bardejov — tituly, autori, kategórie, dostupnosť exemplárov a umiestnenie v trakte.";

  return (
    <>
      <JsonLd
        data={[
          listCollectionJsonLd({
            path: "/books",
            name: "Knižný fond",
            description: catalogDescription,
            numberOfItems: booksPage.totalCount,
            listItems: books.slice(0, 12).map((book) => ({
              name: book.title,
              path: `/books/${book.id}`,
            })),
          }),
          breadcrumbJsonLd([
            { name: "Domov", path: "/" },
            { name: "Knihy", path: "/books" },
          ]),
        ]}
      />
      <BooksCatalog
        initialBooks={books}
        initialCategories={categories}
        initialAuthors={authors}
        shelfZones={shelfZones}
      />
    </>
  );
}

export default function BooksPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <Suspense fallback={<CatalogSkeleton rows={6} variant="books" />}>
        <BooksPageContent />
      </Suspense>
    </div>
  );
}
