import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(404);

/** Canonical 404 UI is `not-found.tsx`; this route triggers it. */
export default function NotFoundAliasPage() {
  notFound();
}
