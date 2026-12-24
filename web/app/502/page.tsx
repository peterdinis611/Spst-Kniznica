import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(502);

export default function BadGatewayPage() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={502} />
    </HttpStatusPageShell>
  );
}
