import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(500);

export default function InternalErrorPage() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={500} />
    </HttpStatusPageShell>
  );
}
