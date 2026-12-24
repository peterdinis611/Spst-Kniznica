import type { Metadata } from "next";
import {
  HttpStatusPageShell,
  HttpStatusPanel,
} from "@/components/routing/HttpStatusPanel";
import { buildStatusMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildStatusMetadata(404);

export default function NotFound() {
  return (
    <HttpStatusPageShell>
      <HttpStatusPanel code={404} />
    </HttpStatusPageShell>
  );
}
