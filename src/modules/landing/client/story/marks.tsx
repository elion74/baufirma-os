import Link from "next/link";
import { cn } from "@/shared/lib/utils";

/** Messpunkt-Signatur: Kreuz im Kreis. */
export function SurveyMark({ className, strokeWidth = 1.6 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M12 2v20M2 12h20" stroke="currentColor" strokeWidth={strokeWidth} />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-[#2e3236] bg-[#111315]/85 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Foresight – Startseite">
          <SurveyMark className="text-mark size-[18px]" />
          <span className="font-display text-xl font-semibold tracking-tight">Foresight</span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-3" aria-label="Hauptnavigation">
          <Link href="/present" className="hidden h-9 items-center px-3 text-sm text-[#c9c5bb] hover:text-chalk sm:inline-flex">
            Präsentation
          </Link>
          <Link
            href="/join"
            className="bg-mark inline-flex h-9 items-center rounded-[3px] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#c4106b]"
          >
            Unternehmen analysieren
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-[#2e3236] bg-night">
      <div className="mx-auto grid max-w-[1600px] gap-6 px-4 py-10 text-sm text-[#9aa2a9] sm:grid-cols-3 sm:px-8">
        <div>
          <p className="label-mono text-[#6b747c]">Datenquellen</p>
          <p className="mt-2">TED – Amt für Veröffentlichungen der Europäischen Union</p>
          <p>Karten © OpenStreetMap-Mitwirkende</p>
        </div>
        <div>
          <p className="label-mono text-[#6b747c]">Hinweis</p>
          <p className="mt-2">
            Prototyp aus einem Hackathon. Bewertungen sind Entscheidungshilfen, keine Rechtsberatung; die Gewichtung ist
            vorläufig.
          </p>
        </div>
        <div className="sm:text-right">
          <p className="label-mono text-[#6b747c]">Foresight</p>
          <p className="mt-2">Öffentliche Bauausschreibungen für Bau- und Infrastrukturunternehmen</p>
        </div>
      </div>
    </footer>
  );
}
