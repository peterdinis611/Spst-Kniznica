import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(409);

export default function ConflictPage() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={409} />
    </HttpStatusPageShell>
  );
}
