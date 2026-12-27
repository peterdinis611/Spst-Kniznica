"use client";

import { AppCrashPanel } from "@/components/routing/AppCrashPanel";
import "./globals.css";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="sk">
      <body className="min-h-dvh bg-paper text-ink antialiased">
        <AppCrashPanel
          error={error}
          title="Kritická chyba"
          description="Aplikáciu sa nepodarilo obnoviť. Skús to znova; ak problém pretrváva, obnov stránku."
          onRetry={reset}
        />
      </body>
    </html>
  );
}
