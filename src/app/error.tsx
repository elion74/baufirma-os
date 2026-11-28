"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { StateScreen } from "./(dashboard)/_shell/state-screen";

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String((error as { digest?: string }).digest ?? "") : "";

  return (
    <main className="min-h-dvh bg-background">
      <StateScreen
        className="min-h-dvh"
        eyebrow={digest ? `Fehler · ${digest}` : "Fehler"}
        title="Etwas ist schiefgelaufen."
        description="Die Seite konnte nicht geladen werden. Versuchen Sie es erneut. Bleibt der Fehler, laden Sie die Seite neu."
        actions={
          <>
            <Button onClick={() => retry()}>
              <RotateCw />
              Erneut versuchen
            </Button>
            <Button asChild variant="ghost">
              <Link href="/">Startseite</Link>
            </Button>
          </>
        }
      />
    </main>
  );
}
