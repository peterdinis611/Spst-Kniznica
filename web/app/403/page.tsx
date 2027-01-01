import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(403);

export default function ForbiddenPage() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={403} />
    </HttpStatusPageShell>
  );
}
