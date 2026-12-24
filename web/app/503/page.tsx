import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(503);

export default function ServiceUnavailablePage() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={503} />
    </HttpStatusPageShell>
  );
}
