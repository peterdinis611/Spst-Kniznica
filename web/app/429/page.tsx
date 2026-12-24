import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(429);

export default function TooManyRequestsPage() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={429} />
    </HttpStatusPageShell>
  );
}
