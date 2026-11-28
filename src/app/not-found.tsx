import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { StateScreen } from "./(dashboard)/_shell/state-screen";

export const metadata: Metadata = { title: "Seite nicht gefunden" };

export default function NotFound() {
  return (
    <main className="min-h-dvh bg-background">
      <StateScreen
        className="min-h-dvh"
        eyebrow="404"
        title="Diese Seite gibt es nicht."
        description="Der Link ist veraltet oder falsch geschrieben. Ihre Ausschreibungen finden Sie in der Übersicht."
        actions={
          <>
            <Button asChild>
              <Link href="/overview">Zur Übersicht</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/">
                <ArrowLeft />
                Startseite
              </Link>
            </Button>
          </>
        }
      />
    </main>
  );
}
