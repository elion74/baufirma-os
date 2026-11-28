import type { Metadata } from "next";
import Link from "next/link";
import { StatusMessage, primaryAction, secondaryAction } from "@/shared/ui/status-message";

export const metadata: Metadata = { title: "Seite nicht gefunden" };

export default function NotFound() {
  return (
    <main className="bg-background text-foreground min-h-dvh">
      <StatusMessage
        code="404"
        title="Diese Seite gibt es nicht"
        actions={
          <>
            <Link href="/opportunities" className={primaryAction}>
              Zu den Chancen
            </Link>
            <Link href="/" className={secondaryAction}>
              Zur Startseite
            </Link>
          </>
        }
      >
        Der Link ist veraltet oder falsch geschrieben.
      </StatusMessage>
    </main>
  );
}
