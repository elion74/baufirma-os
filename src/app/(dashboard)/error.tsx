"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { StateScreen } from "./_shell/state-screen";

/** Fehler innerhalb der App: Seitenleiste/Navigation bleiben stehen, nur der Inhalt wird ersetzt. */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String((error as { digest?: string }).digest ?? "") : "";

  return (
    <StateScreen
      eyebrow={digest ? `Fehler · ${digest}` : "Fehler"}
      title="Dieser Bereich konnte nicht geladen werden."
      description="Ihre Daten sind nicht verloren. Versuchen Sie es erneut oder wechseln Sie zur Übersicht."
      actions={
        <>
          <Button onClick={() => retry()}>
            <RotateCw />
            Erneut versuchen
          </Button>
          <Button asChild variant="ghost">
            <Link href="/overview">Zur Übersicht</Link>
          </Button>
        </>
      }
    />
  );
}
