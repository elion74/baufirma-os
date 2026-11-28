"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusMessage, primaryAction, secondaryAction } from "@/shared/ui/status-message";

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[foresight] Seitenfehler", error);
  }, [error]);
  return (
    <main className="bg-background text-foreground min-h-dvh">
      <StatusMessage
        code={error.digest ? `Fehler · ${error.digest.slice(0, 8)}` : "Fehler"}
        title="Da ist etwas schiefgelaufen"
        live="assertive"
        actions={
          <>
            <button type="button" onClick={reset} className={primaryAction}>
              Erneut versuchen
            </button>
            <Link href="/" className={secondaryAction}>
              Zur Startseite
            </Link>
          </>
        }
      >
        Diese Seite konnte nicht angezeigt werden. Ihre Daten sind nicht verloren – versuchen Sie es erneut oder kehren
        Sie zur Startseite zurück.
      </StatusMessage>
    </main>
  );
}
