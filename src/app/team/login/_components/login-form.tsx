"use client";

import { ArrowRight, LockKeyhole } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { ForesightLogo } from "@/shared/ui/logo";

/**
 * Team-Anmeldung. Funktioniert auch ohne JavaScript (klassischer Form-POST mit Weiterleitung);
 * mit JavaScript bleibt die Seite stehen und zeigt Fehler direkt an.
 */
export function TeamLoginForm({ next, initialError }: { next: string; initialError: string | null }) {
  const [error, setError] = useState<string | null>(initialError);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    if (!password) {
      setError("Bitte das Team-Passwort eingeben.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/team/login", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ password, next }),
      });
      const body = (await response.json().catch(() => null)) as { next?: string; error?: string } | null;
      if (response.ok && body?.next) {
        // volle Navigation, damit der Proxy das neue Cookie sieht
        window.location.assign(body.next);
        return;
      }
      setError(body?.error ?? "Die Anmeldung ist fehlgeschlagen. Bitte erneut versuchen.");
    } catch {
      setError("Keine Verbindung zum Server. Bitte erneut versuchen.");
    }
    setPending(false);
  }

  return (
    <main className="dark bg-background text-foreground flex min-h-dvh flex-col px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="mx-auto flex h-10 w-full max-w-[26rem] items-center">
        <ForesightLogo size="mobile" />
      </header>

      <section className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center pb-20">
        <div className="bg-muted text-muted-foreground mb-6 inline-flex size-10 items-center justify-center rounded-full">
          <LockKeyhole className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
        </div>
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em]">Team-Bereich</h1>
        <p className="text-muted-foreground mt-2 text-[0.9375rem] leading-[1.55]">
          Beamer, Control Room und Pitch sind nur für das Foresight-Team.
        </p>

        <form method="post" action="/api/team/login" onSubmit={submit} className="mt-8" noValidate>
          <input type="hidden" name="next" value={next} />
          <label htmlFor="team-password" className="text-[0.8125rem] font-medium">
            Passwort
          </label>
          <Input
            id="team-password"
            name="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "team-login-error" : undefined}
            className="mt-2 h-11 md:h-11"
          />
          <p id="team-login-error" role="alert" aria-live="polite" className="text-destructive mt-2 min-h-5 text-[0.8125rem]">
            {error}
          </p>
          <Button type="submit" variant="brand" size="lg" disabled={pending} className="mt-4 w-full">
            {pending ? "Anmeldung läuft …" : "Anmelden"}
            {!pending && <ArrowRight aria-hidden />}
          </Button>
        </form>
      </section>
    </main>
  );
}
