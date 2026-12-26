"use client";

import { ToolShell } from "@/components/admin/tools/ToolShell";
import { WaitlistBoard } from "@/components/catalog/WaitlistBoard";
import type { WaitlistEntry } from "@/lib/bookings";

export function WaitlistToolsPage({
  initialEntries,
}: {
  /** Storybook seed. When set, the staff waitlist action is skipped. */
  initialEntries?: WaitlistEntry[];
}) {
  const getAccessToken = async () => null;

  return (
    <ToolShell
      title="Čakací zoznam"
      eyebrow="Výpožičky · fronta"
      lead="Prehľad aktívnych položiek, promote prvého čakateľa a odstránenie z fronty."
    >
      <WaitlistBoard
        getAccessToken={getAccessToken}
        entraEnabled={false}
        heading="Fronta čakateľov"
        allowPromote
        initialEntries={initialEntries}
      />
    </ToolShell>
  );
}
