import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(410);

export default function GonePage() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={410} />
    </HttpStatusPageShell>
  );
}
