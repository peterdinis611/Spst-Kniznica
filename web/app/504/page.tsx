import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(504);

export default function GatewayTimeoutPage() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={504} />
    </HttpStatusPageShell>
  );
}
