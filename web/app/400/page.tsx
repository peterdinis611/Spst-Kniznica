import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(400);

export default function BadRequestPage() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={400} />
    </HttpStatusPageShell>
  );
}
