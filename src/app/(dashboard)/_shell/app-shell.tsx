"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileText,
  KanbanSquare,
  LayoutDashboard,
  MonitorPlay,
  PanelLeft,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { useCompany } from "@/modules/auth/client/use-session";
import { cn } from "@/shared/lib/utils";
import { ForesightLogo } from "@/shared/ui/logo";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { SIDEBAR_COOKIE, SIDEBAR_STORAGE_KEY, type SidebarState } from "./sidebar-state";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV: readonly NavItem[] = [
  { href: "/overview", label: "Übersicht", icon: LayoutDashboard },
  { href: "/opportunities", label: "Ausschreibungen", icon: FileText },
  { href: "/acquisition", label: "Akquise", icon: KanbanSquare },
];

const SECONDARY: readonly NavItem[] = [
  { href: "/present", label: "Live-Präsentation", icon: MonitorPlay },
  { href: "/settings", label: "Einstellungen", icon: Settings },
];

const EASE = "ease-[cubic-bezier(0.2,0,0,1)]";
/** Beschriftungen blenden nur aus (kein Umbruch, kein Reflow) – die Spalte schneidet ab. */
const FADE = cn("transition-opacity duration-150 motion-reduce:transition-none", EASE);
/** Fokus nur für Tastatur – innen liegend, damit er in der schmalen Leiste nicht abgeschnitten wird. */
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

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

/** Tooltip nur im eingeklappten Zustand – ausgeklappt steht die Beschriftung ja daneben. */
function RailTip({
  enabled,
  label,
  shortcut,
  children,
}: {
  enabled: boolean;
  label: string;
  shortcut?: string;
  children: React.ReactElement;
}) {
  return (
    <Tooltip open={enabled ? undefined : false}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {label}
        {shortcut ? (
          <kbd data-slot="kbd" className="bg-white/15 px-1 font-sans text-[0.6875rem] leading-4">
            {shortcut}
          </kbd>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}

function SideLink({
  item,
  active,
  collapsed,
  secondary,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  secondary?: boolean;
}) {
  const Icon = item.icon;
  return (
    <RailTip enabled={collapsed} label={item.label}>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex h-9 items-center gap-2.5 rounded-md pr-2.5 pl-[11px] whitespace-nowrap transition-colors duration-150",
          EASE,
          FOCUS,
          secondary ? "text-[0.8125rem]" : "text-sm",
          active
            ? "bg-muted font-medium text-foreground"
            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
        )}
      >
        {active ? (
          <span
            aria-hidden="true"
            className={cn(
              "absolute top-1/2 -translate-y-1/2 bg-brand transition-all duration-200 motion-reduce:transition-none",
              EASE,
              collapsed ? "left-[3px] size-1 rounded-full" : "-left-3 h-5 w-0.5 rounded-r-full",
            )}
          />
        ) : null}
        <Icon className={cn("size-[18px] shrink-0", active ? "text-brand" : "text-current")} strokeWidth={1.75} />
        <span className={cn(FADE, collapsed && "opacity-0")}>{item.label}</span>
      </Link>
    </RailTip>
  );
}

const persist = (state: SidebarState) => {
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, state);
  } catch {
    /* privates Fenster o. Ä. – Cookie reicht */
  }
  document.cookie = `${SIDEBAR_COOKIE}=${state}; path=/; max-age=31536000; samesite=lax`;
};

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.isContentEditable || t.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [role='textbox']") !== null);

export function AppShell({
  children,
  initialSidebar = "expanded",
}: {
  children: React.ReactNode;
  initialSidebar?: SidebarState;
}) {
  const pathname = usePathname();
  const company = useCompany();
  const c = company.data ?? undefined;
  const [collapsed, setCollapsed] = useState(initialSidebar === "collapsed");

  const toggle = useCallback(() => {
    const next = !collapsed;
    persist(next ? "collapsed" : "expanded");
    setCollapsed(next);
  }, [collapsed]);

  // Kürzel „[“ – nicht beim Tippen, nicht mit Modifikatoren.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "[" || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || e.repeat) return;
      if (isTyping(e.target)) return;
      if (!window.matchMedia("(min-width: 1024px)").matches) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  const toggleLabel = collapsed ? "Seitenleiste ausklappen" : "Seitenleiste einklappen";
  const profileLabel = c?.name ? `Unternehmensprofil: ${c.name}` : "Unternehmensprofil";

  return (
    <div
      data-sidebar={collapsed ? "collapsed" : "expanded"}
      style={{ "--sidebar-w": collapsed ? "64px" : "232px" } as React.CSSProperties}
      className={cn(
        "min-h-dvh bg-background text-foreground lg:grid lg:grid-cols-[var(--sidebar-w)_minmax(0,1fr)]",
        "transition-[grid-template-columns] duration-200 motion-reduce:transition-none",
        EASE,
      )}
    >
      <a
        href="#inhalt"
        className="sr-only z-50 rounded-md bg-card px-3 py-2 text-sm font-medium shadow-sm focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Zum Inhalt springen
      </a>
      {/* Desktop-Seitenleiste: Spalte trägt Fläche + Linie, die Leiste selbst bleibt sticky */}
      <div className="hidden min-w-0 border-r border-border bg-card lg:block">
        <aside id="app-sidebar" aria-label="Seitenleiste" className="sticky top-0 flex h-dvh flex-col overflow-hidden">
          <div className="flex h-14 shrink-0 items-center px-5">
            <Link
              href="/overview"
              className={cn("-mx-1.5 rounded-md px-1.5 py-1", FOCUS)}
              aria-label="Foresight – Übersicht"
            >
              <ForesightLogo size="sidebar" className="text-foreground" wordmarkClassName={cn(FADE, collapsed && "opacity-0")} />
            </Link>
          </div>

          <nav aria-label="Hauptnavigation" className="mt-2 flex flex-col gap-0.5 px-3">
            {NAV.map((n) => (
              <SideLink key={n.href} item={n} active={isActive(pathname, n.href)} collapsed={collapsed} />
            ))}
          </nav>

          <div className="mx-[23px] my-3 h-px bg-border" />

          <nav aria-label="Weitere" className="flex flex-col gap-0.5 px-3">
            {SECONDARY.map((n) => (
              <SideLink key={n.href} item={n} active={isActive(pathname, n.href)} collapsed={collapsed} secondary />
            ))}
          </nav>

          <div className="mt-auto flex flex-col gap-1 px-3 pb-3">
            <RailTip enabled={collapsed} label={profileLabel}>
              <Link
                href="/settings"
                aria-label={collapsed ? profileLabel : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-1 py-1.5 whitespace-nowrap transition-colors duration-150 hover:bg-muted/60",
                  EASE,
                  FOCUS,
                )}
              >
                <Avatar name={c?.name} />
                <span className={cn("min-w-0 flex-1", FADE, collapsed && "opacity-0")}>
                  <span className="block truncate text-[0.8125rem] leading-tight font-medium text-foreground">
                    {c?.name ?? "Unternehmen"}
                  </span>
                  <span className="mt-0.5 block truncate text-xs leading-tight text-muted-foreground">
                    {c ? `${c.location.label} · ${c.searchRadiusKm} km` : "Profil bearbeiten"}
                  </span>
                </span>
              </Link>
            </RailTip>
            <div className="mx-[11px] my-1 h-px bg-border" />
            <RailTip enabled label={toggleLabel} shortcut="[">
              <button
                type="button"
                onClick={toggle}
                aria-expanded={!collapsed}
                aria-controls="app-sidebar"
                aria-label={toggleLabel}
                aria-keyshortcuts="["
                className={cn(
                  "flex h-9 items-center gap-2.5 rounded-md pr-2.5 pl-[11px] text-[0.8125rem] whitespace-nowrap text-muted-foreground transition-colors duration-150 hover:bg-muted/60 hover:text-foreground",
                  EASE,
                  FOCUS,
                )}
              >
                <PanelLeft className="size-[18px] shrink-0" strokeWidth={1.75} />
                <span aria-hidden="true" className={cn(FADE, collapsed && "opacity-0")}>
                  Einklappen
                </span>
              </button>
            </RailTip>
          </div>
        </aside>
      </div>

      {/* Mobile Kopfzeile */}
      <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between border-b border-border bg-background pt-[env(safe-area-inset-top)] pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:hidden">
        <Link href="/overview" aria-label="Foresight – Übersicht" className="-mx-1 rounded-md px-1 py-1">
          <ForesightLogo size="mobile" className="text-foreground" />
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={c?.name ? `Menü: ${c.name}` : "Menü"}
            className="-m-1 rounded-full p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Avatar name={c?.name} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-60">
            <DropdownMenuLabel className="font-normal">
              <span className="block truncate text-[0.8125rem] font-medium text-foreground">
                {c?.name ?? "Unternehmen"}
              </span>
              {c ? (
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {c.location.label} · {c.searchRadiusKm} km
                </span>
              ) : null}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <Settings className="size-4" strokeWidth={1.75} />
                Unternehmensprofil
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/present">
                <MonitorPlay className="size-4" strokeWidth={1.75} />
                Live-Präsentation
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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
                FOCUS,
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
