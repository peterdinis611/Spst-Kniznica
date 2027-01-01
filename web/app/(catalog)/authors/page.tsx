import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AuthorsCatalog } from "@/components/catalog/AuthorsCatalog";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { JsonLd } from "@/components/seo/JsonLd";
import { searchAuthorsAction } from "@/lib/catalog/actions";
import { requireCatalogActionData } from "@/lib/catalog/require-action-data";
import {
  AUTHORS_FILTER_QUERY_KEYS,
  catalogSearchParamsAreFiltered,
} from "@/lib/seo/catalog-query-index";
import { breadcrumbJsonLd, listCollectionJsonLd } from "@/lib/seo/json-ld";
import { buildPageMetadata } from "@/lib/seo/metadata";

type AuthorsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  searchParams,
}: AuthorsPageProps): Promise<Metadata> {
  const params = await searchParams;
  const filtered = catalogSearchParamsAreFiltered(
    params,
    AUTHORS_FILTER_QUERY_KEYS,
  );

  return buildPageMetadata({
    title: "Autori",
    description:
      "Abecedný prehľad autorov vo fonde SPST Knižnice s biografiami a národnosťou.",
    path: "/authors",
    keywords: ["autori", "biografie"],
    noIndex: filtered,
  });
}

async function AuthorsPageContent() {
  await connection();
  const page = requireCatalogActionData(
    await searchAuthorsAction({ page: 1, pageSize: 40 }),
    "Autorov sa nepodarilo načítať.",
  );
  const authors = page.items;
  const initials = [
    ...new Set(authors.map((author) => author.name.charAt(0).toUpperCase())),
  ].sort((a, b) => a.localeCompare(b, "sk"));

  const description =
    "Abecedný prehľad autorov vo fonde SPST Knižnice s biografiami a národnosťou.";

  return (
    <>
      <JsonLd
        data={[
          listCollectionJsonLd({
            path: "/authors",
            name: "Autori",
            description,
            numberOfItems: page.totalCount,
            listItems: authors.slice(0, 12).map((author) => ({
              name: author.name,
              path: `/authors/${author.id}`,
            })),
          }),
          breadcrumbJsonLd([
            { name: "Domov", path: "/" },
            { name: "Autori", path: "/authors" },
          ]),
        ]}
      />
      <AuthorsCatalog initialAuthors={authors} initials={initials} />
    </>
  );
}

export default function AuthorsPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <Suspense fallback={<CatalogSkeleton rows={5} />}>
        <AuthorsPageContent />
      </Suspense>
    </div>
  );
}
