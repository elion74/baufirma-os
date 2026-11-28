import Link from "next/link";
import { ForesightLogo } from "@/shared/ui/logo";

const JOIN_URL = "foresight.maximwerner.de/join";

const STEPS = [
  { n: "01", label: "QR-Code scannen" },
  { n: "02", label: "Bauunternehmen auswählen" },
  { n: "03", label: "Passende Projekte entdecken" },
] as const;

/**
 * Einstiegsseite. Reine Server-Komponente ohne Client-JS.
 * Legt KEINE Session an und ruft keine session.*-Prozeduren auf.
 */
export function Home() {
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <style>{`
        @keyframes fs-enter { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
        .fs-enter { animation: fs-enter 300ms cubic-bezier(0.2, 0, 0, 1) both; }
        @media (prefers-reduced-motion: reduce) { .fs-enter { animation: none; } }
      `}</style>

      <header className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between px-6 md:h-20 md:px-10">
        <Link href="/" aria-label="Foresight – Startseite" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ForesightLogo size="landing" />
        </Link>
        <PresentLink className="hidden md:flex" />
      </header>

      <main className="mx-auto grid w-full max-w-[1280px] flex-1 grid-cols-1 content-start gap-y-12 px-6 pb-10 pt-4 md:content-center lg:grid-cols-12 md:gap-x-10 md:px-10 md:py-12 lg:gap-x-16">
        <section className="fs-enter lg:col-span-7 lg:self-center">
          <h1 className="max-w-[13ch] text-[36px] leading-[1.08] font-semibold tracking-[-0.02em] text-balance sm:text-[44px] lg:text-[56px] lg:leading-[1.04]">
            Entdecken Sie Ihre nächste Baustelle.
          </h1>
          <p className="mt-5 max-w-[34ch] text-[17px] leading-[1.5] text-muted-foreground md:mt-6 md:text-[18px]">
            Foresight findet öffentliche Ausschreibungen, die zu Ihrem Unternehmen passen.
          </p>

          <Link
            href="/join"
            className="mt-8 inline-flex h-12 w-full items-center justify-center rounded-md bg-brand px-6 text-[15px] font-medium text-white transition-colors duration-150 hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:mt-10 md:w-auto"
          >
            Unternehmen analysieren
          </Link>

          <div className="mt-12 md:mt-16">
            <h2 className="text-[13px] text-muted-foreground">So funktioniert&apos;s</h2>
            <ol className="mt-3 grid grid-cols-1 md:mt-4 md:grid-cols-3 md:gap-6 lg:max-w-[640px]">
              {STEPS.map((s) => (
                <li
                  key={s.n}
                  className="flex items-baseline gap-4 border-t border-border py-3 md:flex-col md:gap-2 md:pt-4 md:pb-0"
                >
                  <span className="text-[13px] tabular-nums text-muted-foreground">{s.n}</span>
                  <span className="text-[15px] leading-snug font-medium">{s.label}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-6 md:hidden">
            <PresentLink className="inline-flex" />
            <details className="group mt-5 border-t border-border pt-4">
              <summary className="cursor-pointer list-none text-[13px] text-muted-foreground [&::-webkit-details-marker]:hidden">
                Auf einem anderen Gerät öffnen
                <span className="ml-1 inline-block transition-transform group-open:rotate-90">›</span>
              </summary>
              <div className="mt-4 flex items-center gap-4">
                <div className="rounded-lg border border-border bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/qr-join.svg" alt={`QR-Code zu ${JOIN_URL}`} width={120} height={120} loading="lazy" />
                </div>
                <p className="text-[13px] text-muted-foreground">{JOIN_URL}</p>
              </div>
            </details>
          </div>
        </section>

        <aside className="fs-enter hidden [animation-delay:80ms] md:block lg:col-span-5 lg:flex lg:justify-end lg:self-center">
          <figure className="flex items-center gap-6 rounded-xl border border-border bg-white p-2 pr-6 lg:w-[412px] lg:flex-col lg:items-stretch lg:gap-0 lg:p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/qr-join.svg"
              alt={`QR-Code zu ${JOIN_URL}`}
              width={344}
              height={344}
              className="aspect-square size-[184px] lg:size-auto lg:w-full"
            />
            <figcaption className="lg:border-t lg:border-border lg:px-4 lg:pt-4 lg:pb-3">
              <span className="block text-[15px] font-medium text-foreground">Mit dem Smartphone scannen</span>
              <span className="mt-1 block text-[13px] text-muted-foreground">{JOIN_URL}</span>
            </figcaption>
          </figure>
        </aside>
      </main>

      <footer className="mx-auto flex w-full max-w-[1280px] flex-col gap-1 px-6 pb-6 text-[12px] text-muted-foreground md:flex-row md:justify-between md:px-10 md:pb-8">
        <span>Daten: TED – Amt für Veröffentlichungen der EU</span>
        <span>Hackathon-Prototyp</span>
      </footer>
    </div>
  );
}

function PresentLink({ className = "flex" }: { className?: string }) {
  return (
    <Link
      href="/present"
      className={`items-center gap-2 rounded-md text-[14px] text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
      Live-Präsentation
    </Link>
  );
}
