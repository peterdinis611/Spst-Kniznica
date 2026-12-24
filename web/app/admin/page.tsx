import type { Metadata } from "next";
import { MainContent } from "@/components/a11y/MainContent";
import { ReactAdminMount } from "@/components/admin/ReactAdminMount";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Správa knižnice",
  description: "Prevádzkový pult SPST Knižnice (react-admin).",
  path: "/admin",
  noIndex: true,
});

export default function AdminPage() {
  return (
    <MainContent className="min-h-full flex-1">
      <ReactAdminMount />
    </MainContent>
  );
}
