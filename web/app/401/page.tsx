import type { Metadata } from "next";
import { Status401Page } from "@/components/routing/Status401Client";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(401);

export default function UnauthorizedPage() {
  return <Status401Page />;
}
