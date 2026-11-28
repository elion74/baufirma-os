"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusMessage, primaryAction, secondaryAction } from "@/shared/ui/status-message";

/** Fehlergrenze innerhalb der App-Shell – Navigation bleibt erreichbar. */
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[foresight] Fehler im Dashboard", error);
  }, [error]);
  return (
    <StatusMessage
      className="min-h-[60dvh]"
      code="Fehler · Ansicht"
      title="Ansicht konnte nicht geladen werden"
      live="assertive"
      actions={
        <>
          <button type="button" onClick={reset} className={primaryAction}>
            Erneut versuchen
          </button>
          <Link href="/opportunities" className={secondaryAction}>
            Zu den Chancen
          </Link>
        </>
      }
    >
      Ein unerwarteter Fehler ist aufgetreten. Die übrige Anwendung funktioniert weiter.
    </StatusMessage>
  );
}
