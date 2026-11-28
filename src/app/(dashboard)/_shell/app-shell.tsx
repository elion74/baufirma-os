"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, KanbanSquare, LayoutDashboard, MonitorPlay, type LucideIcon } from "lucide-react";
import { useCompany } from "@/modules/auth/client/use-session";
import { cn } from "@/shared/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV: readonly NavItem[] = [
  { href: "/overview", label: "Übersicht", icon: LayoutDashboard },
  { href: "/opportunities", label: "Ausschreibungen", icon: FileText },
  { href: "/acquisition", label: "Akquise", icon: KanbanSquare },
];

const EASE = "ease-[cubic-bezier(0.2,0,0,1)]";

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

/** Bildmarke: aufgehende Sonne über dem Horizont – ruhig, ohne Fadenkreuz. */
export function ForesightMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn("size-5", className)} aria-hidden="true">
      <rect width="20" height="20" rx="5" fill="currentColor" />
      <path d="M5.5 12.5a4.5 4.5 0 0 1 9 0Z" fill="#fff" />
      <rect x="4" y="14" width="12" height="1.5" rx=".75" fill="#fff" />
    </svg>
  );
}

export function ForesightLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <ForesightMark className="text-brand" />
      <span className="text-[0.9375rem] font-semibold tracking-[-0.01em] text-foreground">Foresight</span>
    </span>
  );
}

const LEGAL = /^(gmbh|ag|kg|ug|ohg|gbr|e\.?k\.?|mbh|co\.?|und|demo)$/i;

function initials(name: string | undefined) {
  if (!name) return "";
  const words = name
    .replace(/[()&+.,]/g, " ")
    .split(/[\s-]+/)
    .filter((w) => w && !LEGAL.test(w) && /\p{L}/u.test(w[0]!));
  return words
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

function Avatar({ name, className }: { name?: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-foreground ring-1 ring-border ring-inset",
        className,
      )}
    >
      {initials(name) || "·"}
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const company = useCompany();
  const c = company.data ?? undefined;

  return (
    <div className="min-h-dvh bg-background text-foreground lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <a
        href="#inhalt"
        className="sr-only z-50 rounded-md bg-card px-3 py-2 text-sm font-medium shadow-sm focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Zum Inhalt springen
      </a>
      {/* Desktop-Seitenleiste: Spalte trägt Fläche + Linie, die Leiste selbst bleibt sticky */}
      <div className="hidden border-r border-border bg-card lg:block">
        <aside className="sticky top-0 flex h-dvh flex-col">
          <div className="flex h-14 items-center px-5">
            <Link href="/overview" className="-mx-1.5 rounded-md px-1.5 py-1" aria-label="Foresight – Übersicht">
              <ForesightLogo />
            </Link>
          </div>

          <nav aria-label="Hauptnavigation" className="mt-2 flex flex-col gap-0.5 px-3">
            {NAV.map((n) => {
              const active = isActive(pathname, n.href);
              const Icon = n.icon;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors duration-150",
                    EASE,
                    active
                      ? "bg-muted font-medium text-foreground"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  <Icon
                    className={cn("size-[18px] shrink-0", active ? "text-brand" : "text-current")}
                    strokeWidth={1.75}
                  />
                  {n.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto flex flex-col gap-1 px-3 pb-3">
            <Link
              href="/present"
              className={cn(
                "flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[0.8125rem] text-muted-foreground transition-colors duration-150 hover:bg-muted/60 hover:text-foreground",
                EASE,
              )}
            >
              <MonitorPlay className="size-4 shrink-0" strokeWidth={1.75} />
              Live-Präsentation
            </Link>
            <div className="mx-2.5 my-1 h-px bg-border" />
            <Link
              href="/onboarding?edit=1"
              title="Profil bearbeiten"
              className={cn(
                "flex items-center gap-3 rounded-md px-2 py-2 transition-colors duration-150 hover:bg-muted/60",
                EASE,
              )}
            >
              <Avatar name={c?.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.8125rem] leading-tight font-medium text-foreground">
                  {c?.name ?? "Unternehmen"}
                </span>
                <span className="mt-0.5 block truncate text-xs leading-tight text-muted-foreground">
                  {c ? `${c.location.label} · ${c.searchRadiusKm} km` : "Profil bearbeiten"}
                </span>
              </span>
            </Link>
          </div>
        </aside>
      </div>

      {/* Mobile Kopfzeile */}
      <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between border-b border-border bg-background pt-[env(safe-area-inset-top)] pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:hidden">
        <Link href="/overview" aria-label="Foresight – Übersicht" className="-mx-1 rounded-md px-1 py-1">
          <ForesightLogo />
        </Link>
        <Link
          href="/onboarding?edit=1"
          aria-label={c?.name ? `Profil bearbeiten: ${c.name}` : "Profil bearbeiten"}
          className="rounded-full"
        >
          <Avatar name={c?.name} />
        </Link>
      </header>

      <main id="inhalt" tabIndex={-1} className="min-w-0 pb-[calc(4rem+env(safe-area-inset-bottom))] outline-none lg:pb-0">
        <div
          key={pathname}
          className={cn(
            "animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-both duration-200 motion-reduce:animate-none",
            EASE,
          )}
        >
          {children}
        </div>
      </main>

      {/* Mobile Bottom-Navigation */}
      <nav
        aria-label="Hauptnavigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          const Icon = n.icon;
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors duration-150",
                EASE,
                active ? "text-brand" : "text-muted-foreground active:text-foreground",
              )}
            >
              <Icon className="size-[22px]" strokeWidth={active ? 1.75 : 1.5} />
              {n.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
