import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(413);

export default function PayloadTooLargePage() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={413} />
    </HttpStatusPageShell>
  );
}
