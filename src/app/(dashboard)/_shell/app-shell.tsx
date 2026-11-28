"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCompany } from "@/modules/auth/client/use-session";
import { cn } from "@/shared/lib/utils";

const NAV = [
  { href: "/opportunities", label: "Chancen", code: "01" },
  { href: "/acquisition", label: "Akquise", code: "02" },
] as const;

/** Messpunkt-Signatur: Kreuz im Kreis */
export function SurveyMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 2v20M2 12h20" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const company = useCompany();
  const c = company.data;

  return (
    <div className="bg-paper text-ink min-h-dvh lg:grid lg:grid-cols-[232px_1fr]">
      <a
        href="#inhalt"
        className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Zum Inhalt springen
      </a>
      {/* Desktop-Seitenleiste */}
      {/* Spalte trägt Fläche + Linie über die volle Seitenhöhe, die Leiste selbst bleibt sticky */}
      <div className="border-rule bg-concrete/60 hidden border-r lg:block">
        <aside className="sticky top-0 flex h-dvh flex-col">
          <Link href="/" className="flex items-center gap-2.5 px-5 pt-5 pb-6">
            <SurveyMark className="text-mark-ink" />
            <span className="font-display text-xl font-semibold tracking-tight">Foresight</span>
          </Link>
          <nav aria-label="Hauptnavigation" className="flex flex-col gap-px px-3">
            {NAV.map((n) => {
              const active = pathname.startsWith(n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-baseline gap-3 rounded-sm px-2.5 py-2 text-[0.9375rem] transition-colors",
                    active ? "bg-ink text-paper" : "text-ink-2 hover:bg-[#dcd8cf]",
                  )}
                >
                  <span className={cn("font-mono text-[0.6875rem]", active ? "text-mark" : "text-steel")}>{n.code}</span>
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="border-rule mt-auto border-t px-5 py-4">
            <p className="label-mono text-steel">Unternehmen</p>
            <p className="mt-1 truncate text-sm font-medium" title={c?.name}>
              {c?.name ?? "—"}
            </p>
            <p className="text-steel mt-0.5 truncate font-mono text-xs">
              {c ? `${c.location.label} · ${c.searchRadiusKm} km Radius` : ""}
            </p>
            <Link href="/onboarding?edit=1" className="text-ink-2 mt-2 inline-block text-xs underline underline-offset-4">
              Profil bearbeiten
            </Link>
          </div>
        </aside>
      </div>

      {/* Mobile Kopfzeile */}
      <header className="border-rule bg-paper/95 sticky top-0 z-30 flex h-12 items-center justify-between border-b px-4 backdrop-blur-sm lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <SurveyMark className="text-mark-ink size-4" />
          <span className="font-display text-lg font-semibold">Foresight</span>
        </Link>
        <span className="text-steel max-w-[50%] truncate font-mono text-[0.6875rem]">{c?.name ?? ""}</span>
      </header>

      <main id="inhalt" tabIndex={-1} className="min-w-0 pb-20 outline-none lg:pb-0">{children}</main>

      {/* Mobile Bottom-Navigation */}
      <nav
        aria-label="Hauptnavigation"
        className="border-rule bg-paper fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV.map((n) => {
          const active = pathname.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-14 flex-col items-center justify-center gap-0.5 text-sm",
                active ? "text-ink font-medium" : "text-steel",
              )}
            >
              {active && <span className="bg-mark absolute inset-x-8 top-0 h-0.5" />}
              <span className="font-mono text-[0.625rem]">{n.code}</span>
              {n.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
